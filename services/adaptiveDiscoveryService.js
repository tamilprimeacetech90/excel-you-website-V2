
const fs = require("fs/promises");
const path = require("path");

const { parse } = require("node-html-parser");
const postcss = require("postcss");

const projectRoot = path.resolve(__dirname, "..");
const publicRoot = path.join(projectRoot, "public");

const referenceDirectory = path.join(
    projectRoot,
    "Adaptive-System",
    "Page-References"
);

const allowedPages = {
    login: "login-reference.json",
    signup: "signup-reference.json"
};

const LOCAL_ORIGIN = "http://adaptive.local";

function isInsideDirectory(root, target) {
    const relative = path.relative(root, target);

    return (
        relative === "" ||
        (
            relative !== ".." &&
            !relative.startsWith(".." + path.sep) &&
            !path.isAbsolute(relative)
        )
    );
}

function resolveResource(reference, baseUrlPath) {
    try {
        const url = new URL(
            reference.trim(),
            LOCAL_ORIGIN + baseUrlPath
        );

        if (
            url.protocol !== "http:" ||
            url.origin !== LOCAL_ORIGIN
        ) {
            return {
                kind: "external",
                href: url.href
            };
        }

        const decodedPath = decodeURIComponent(url.pathname);

        const filePath = path.resolve(
            publicRoot,
            "." + decodedPath
        );

        if (!isInsideDirectory(publicRoot, filePath)) {
            return {
                kind: "blocked",
                href: url.pathname
            };
        }

        return {
            kind: "local",
            href: url.pathname,
            filePath
        };

    } catch (error) {
        return {
            kind: "invalid",
            href: reference,
            error: error.message
        };
    }
}

function extractImportSpecifier(params) {
    const value = params.trim();

    const urlMatch = value.match(
        /url\(\s*(?:(["'])(.*?)\1|([^)]*?))\s*\)/i
    );

    if (urlMatch) {
        return (urlMatch[2] || urlMatch[3] || "").trim();
    }

    const quotedMatch = value.match(
        /^["'](.*?)["']/
    );

    if (quotedMatch) {
        return quotedMatch[1].trim();
    }

    return value.split(/\s+/)[0] || "";
}

function analyseCss(cssText, sourceName) {
    const cleanCss = cssText.replace(/^\uFEFF/, "");

    const root = postcss.parse(cleanCss, {
        from: sourceName
    });

    let ruleCount = 0;
    let selectorCount = 0;
    let declarationCount = 0;
    let mediaQueryCount = 0;

    root.walkRules(rule => {
        ruleCount++;

        selectorCount +=
            rule.selectors ? rule.selectors.length : 1;
    });

    root.walkDecls(() => {
        declarationCount++;
    });

    root.walkAtRules("media", () => {
        mediaQueryCount++;
    });

    return {
        root,
        statistics: {
            ruleCount,
            selectorCount,
            declarationCount,
            mediaQueryCount
        }
    };
}

async function discoverPage(pageId) {

    const configFile = allowedPages[pageId];

    if (!configFile) {
        throw new Error("Unknown adaptive page: " + pageId);
    }

    // Load page reference configuration
    const configPath = path.join(
        referenceDirectory,
        configFile
    );

    const configText = await fs.readFile(
        configPath,
        "utf8"
    );

    const config = JSON.parse(
        configText.replace(/^\uFEFF/, "")
    );

    if (config.pageId !== pageId) {
        throw new Error("Reference page ID mismatch.");
    }

    // Safely locate original HTML
    const htmlPath = path.resolve(
        projectRoot,
        config.sourceHtml
    );

    if (!isInsideDirectory(projectRoot, htmlPath)) {
        throw new Error("Invalid source HTML path.");
    }

    const htmlText = await fs.readFile(
        htmlPath,
        "utf8"
    );

    const document = parse(htmlText);

    const stylesheetMap = new Map();
    const externalStylesheets = [];
    const externalSet = new Set();
    const inlineStyles = [];
    const scripts = [];
    const warnings = [];

    let linkedStylesheetCount = 0;
    let inlineStyleAttributeCount = 0;

    function addExternalStylesheet(url, source, importedBy) {
        const key = url;

        let item = externalStylesheets.find(
            entry => entry.url === key
        );

        if (!item) {
            item = {
                url,
                discoveredFrom: []
            };

            externalStylesheets.push(item);
        }

        const sourceInfo = {
            type: source,
            importedBy: importedBy || null
        };

        const exists = item.discoveredFrom.some(
            entry =>
                entry.type === sourceInfo.type &&
                entry.importedBy === sourceInfo.importedBy
        );

        if (!exists) {
            item.discoveredFrom.push(sourceInfo);
        }

        externalSet.add(key);
    }

    async function processCssImports(root, baseUrlPath, owner) {

        const importRules = [];

        root.walkAtRules("import", rule => {
            importRules.push(rule);
        });

        for (const rule of importRules) {

            const specifier = extractImportSpecifier(
                rule.params
            );

            const resource = resolveResource(
                specifier,
                baseUrlPath
            );

            const importRecord = {
                specifier,
                status: resource.kind,
                href: resource.href || null
            };

            owner.imports.push(importRecord);

            if (resource.kind === "local") {

                await processLocalStylesheet(
                    resource,
                    "imported",
                    owner.href || "inline-style"
                );

            } else if (resource.kind === "external") {

                addExternalStylesheet(
                    resource.href,
                    "css-import",
                    owner.href || "inline-style"
                );

            } else {

                warnings.push(
                    "Could not resolve CSS import: " + specifier
                );
            }
        }
    }

    async function processLocalStylesheet(
        resource,
        discoveryType,
        importedBy
    ) {

        let stylesheet = stylesheetMap.get(resource.href);

        if (stylesheet) {

            if (!stylesheet.discoveredVia.includes(discoveryType)) {
                stylesheet.discoveredVia.push(discoveryType);
            }

            if (
                importedBy &&
                !stylesheet.importedBy.includes(importedBy)
            ) {
                stylesheet.importedBy.push(importedBy);
            }

            // Prevent duplicate processing and circular imports
            if (
                stylesheet.status === "reading" ||
                stylesheet.status === "loaded" ||
                stylesheet.status === "missing" ||
                stylesheet.status === "error"
            ) {
                return;
            }
        }

        if (!stylesheet) {
            stylesheet = {
                href: resource.href,
                status: "reading",
                discoveredVia: [discoveryType],
                importedBy: importedBy ? [importedBy] : [],
                imports: [],
                statistics: null
            };

            stylesheetMap.set(
                resource.href,
                stylesheet
            );
        }

        let cssText;

        try {
            cssText = await fs.readFile(
                resource.filePath,
                "utf8"
            );

        } catch (error) {

            stylesheet.status =
                error.code === "ENOENT" ? "missing" : "error";

            warnings.push(
                "Unable to read " + resource.href +
                ": " + error.message
            );

            return;
        }

        try {

            const result = analyseCss(
                cssText,
                resource.href
            );

            stylesheet.statistics = result.statistics;
            stylesheet.status = "loaded";

            await processCssImports(
                result.root,
                resource.href,
                stylesheet
            );

        } catch (error) {

            stylesheet.status = "error";

            warnings.push(
                "CSS parsing error in " + resource.href +
                ": " + error.message
            );
        }
    }

    // Find stylesheets linked from original HTML
    const links = document.querySelectorAll("link[href]");

    for (const link of links) {

        const rel = (link.getAttribute("rel") || "")
            .toLowerCase()
            .split(/\s+/);

        if (!rel.includes("stylesheet")) {
            continue;
        }

        linkedStylesheetCount++;

        const href = link.getAttribute("href");

        const resource = resolveResource(
            href,
            config.pageRoute
        );

        if (resource.kind === "local") {

            await processLocalStylesheet(
                resource,
                "html-link",
                null
            );

        } else if (resource.kind === "external") {

            addExternalStylesheet(
                resource.href,
                "html-link",
                null
            );

        } else {

            warnings.push(
                "Invalid stylesheet reference: " + href
            );
        }
    }

    // Analyse inline style blocks
    const styleTags = document.querySelectorAll("style");

    for (let index = 0; index < styleTags.length; index++) {

        const cssText = styleTags[index].text || "";

        const inlineRecord = {
            index: index + 1,
            status: "loaded",
            imports: [],
            statistics: null
        };

        try {

            const result = analyseCss(
                cssText,
                config.sourceHtml + "#inline-style-" + (index + 1)
            );

            inlineRecord.statistics = result.statistics;

            await processCssImports(
                result.root,
                config.pageRoute,
                {
                    href: null,
                    imports: inlineRecord.imports
                }
            );

        } catch (error) {

            inlineRecord.status = "error";

            warnings.push(
                "Inline style parsing error: " + error.message
            );
        }

        inlineStyles.push(inlineRecord);
    }

    inlineStyleAttributeCount =
        document.querySelectorAll("[style]").length;

    // Record JavaScript references for later dependency analysis
    const scriptTags = document.querySelectorAll("script[src]");

    for (const script of scriptTags) {
        scripts.push(
            script.getAttribute("src")
        );
    }

    const localStylesheets = Array.from(
        stylesheetMap.values()
    );

    const loadedStylesheets = localStylesheets.filter(
        item => item.status === "loaded"
    );

    const totalRules = localStylesheets.reduce(
        (sum, item) =>
            sum + (item.statistics?.ruleCount || 0),
        0
    );

    const totalSelectors = localStylesheets.reduce(
        (sum, item) =>
            sum + (item.statistics?.selectorCount || 0),
        0
    );

    const totalMediaQueries = localStylesheets.reduce(
        (sum, item) =>
            sum + (item.statistics?.mediaQueryCount || 0),
        0
    );

    return {
        success: true,

        page: {
            pageId: config.pageId,
            pageRoute: config.pageRoute,
            sourceHtml: config.sourceHtml
        },

        masterViewport: config.masterViewport,

        summary: {
            linkedStylesheetCount,
            localStylesheetCount: localStylesheets.length,
            loadedStylesheetCount: loadedStylesheets.length,
            externalStylesheetCount: externalStylesheets.length,
            inlineStyleBlockCount: inlineStyles.length,
            inlineStyleAttributeCount,
            scriptReferenceCount: scripts.length,
            totalCssRules: totalRules,
            totalSelectors,
            totalMediaQueries
        },

        localStylesheets,
        externalStylesheets,
        inlineStyles,
        scripts,
        warnings
    };
}

module.exports = {
    discoverPage
};
