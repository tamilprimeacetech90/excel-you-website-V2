
const fs = require("fs/promises");
const path = require("path");
const { chromium } = require("playwright");

const PROJECT_ROOT = path.resolve(__dirname, "..");

const BASE_URL =
    process.env.ADAPTIVE_BASE_URL || "http://127.0.0.1:3001";

const VIEWPORT = {
    width: 1372,
    height: 770
};

const SCREEN = {
    width: 1372,
    height: 858
};

const DEVICE_SCALE_FACTOR = 1.05;

const OUTPUT_DIRECTORY = path.join(
    PROJECT_ROOT,
    "Adaptive-System",
    "Layout-Analysis"
);

const PAGES = [
    {
        pageId: "login",
        route: "/student-login.html",
        themes: ["dark", "light"]
    },
    {
        pageId: "signup",
        route: "/newstudentsignupform.html",
        themes: ["dark", "light"]
    }
];

async function inspectRenderedPage(page) {

    return await page.evaluate(() => {

        const round = value =>
            Math.round(value * 100) / 100;

        const cssEscape = value => {
            return window.CSS && CSS.escape
                ? CSS.escape(value)
                : value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
        };

        // Build a readable selector for each element.
        function buildSelector(element) {

            if (!element || element.nodeType !== 1) {
                return null;
            }

            const parts = [];
            let current = element;

            while (
                current &&
                current.nodeType === 1 &&
                current !== document
            ) {
                const tag = current.localName;

                if (!tag) break;

                if (current.id) {
                    parts.unshift(
                        tag + "#" + cssEscape(current.id)
                    );
                    break;
                }

                let segment = tag;

                const classes = Array.from(current.classList || [])
                    .slice(0, 3);

                if (classes.length) {
                    segment += classes
                        .map(name => "." + cssEscape(name))
                        .join("");
                }

                const parent = current.parentElement;

                if (parent) {
                    const siblings = Array.from(parent.children)
                        .filter(child => child.localName === tag);

                    if (siblings.length > 1) {
                        const position = siblings.indexOf(current) + 1;
                        segment += `:nth-of-type(${position})`;
                    }
                }

                parts.unshift(segment);
                current = parent;
            }

            return parts.join(" > ");
        }

        const properties = [
            "display",
            "position",
            "boxSizing",
            "width",
            "height",
            "minWidth",
            "maxWidth",
            "minHeight",
            "maxHeight",

            "top",
            "right",
            "bottom",
            "left",
            "zIndex",

            "marginTop",
            "marginRight",
            "marginBottom",
            "marginLeft",

            "paddingTop",
            "paddingRight",
            "paddingBottom",
            "paddingLeft",

            "fontFamily",
            "fontSize",
            "fontWeight",
            "fontStyle",
            "lineHeight",
            "letterSpacing",
            "textAlign",
            "textTransform",

            "color",
            "backgroundColor",
            "backgroundImage",

            "borderTopWidth",
            "borderRightWidth",
            "borderBottomWidth",
            "borderLeftWidth",
            "borderTopColor",
            "borderRadius",

            "boxShadow",
            "transform",
            "opacity",
            "visibility",

            "flexDirection",
            "flexWrap",
            "flexGrow",
            "flexShrink",
            "flexBasis",
            "alignItems",
            "alignSelf",
            "justifyContent",
            "alignContent",
            "gap",
            "rowGap",
            "columnGap",

            "gridTemplateColumns",
            "gridTemplateRows",

            "overflow",
            "overflowX",
            "overflowY"
        ];

        const elements = Array.from(
            document.querySelectorAll("*")
        );

        const elementRecords = elements.map(
            (element, index) => {

                const rect = element.getBoundingClientRect();
                const style = getComputedStyle(element);

                const computed = {};

                for (const property of properties) {
                    computed[property] = style[property];
                }

                const visible =
                    style.display !== "none" &&
                    style.visibility !== "hidden" &&
                    rect.width > 0 &&
                    rect.height > 0;

                const inViewport =
                    rect.right > 0 &&
                    rect.bottom > 0 &&
                    rect.left < window.innerWidth &&
                    rect.top < window.innerHeight;

                const attributes = {};

                // Do not collect input values or entered user data.
                const safeAttributes = [
                    "id",
                    "class",
                    "role",
                    "aria-label",
                    "name",
                    "type",
                    "placeholder",
                    "href",
                    "src",
                    "alt",
                    "data-theme"
                ];

                for (const name of safeAttributes) {
                    if (element.hasAttribute(name)) {
                        attributes[name] =
                            element.getAttribute(name);
                    }
                }

                return {
                    index,
                    tag: element.localName,
                    selector: buildSelector(element),
                    parentSelector: buildSelector(
                        element.parentElement
                    ),

                    attributes,

                    childElementCount:
                        element.childElementCount,

                    visible,
                    inViewport,

                    rectangle: {
                        x: round(rect.x),
                        y: round(rect.y),
                        documentX: round(
                            rect.x + window.scrollX
                        ),
                        documentY: round(
                            rect.y + window.scrollY
                        ),
                        width: round(rect.width),
                        height: round(rect.height),
                        top: round(rect.top),
                        right: round(rect.right),
                        bottom: round(rect.bottom),
                        left: round(rect.left)
                    },

                    computed
                };
            }
        );

        // Inspect loaded stylesheet inventory.
        const stylesheets = Array.from(
            document.styleSheets
        ).map(sheet => {

            let ruleCount = null;
            let accessible = false;

            try {
                ruleCount = sheet.cssRules.length;
                accessible = true;
            } catch (error) {
                // Cross-origin CSS may block CSSOM access.
            }

            return {
                href: sheet.href,
                disabled: sheet.disabled,
                media: sheet.media
                    ? sheet.media.mediaText
                    : "all",
                accessible,
                ruleCount,
                ownerTag: sheet.ownerNode
                    ? sheet.ownerNode.tagName.toLowerCase()
                    : null
            };
        });

        const visibleCount = elementRecords.filter(
            item => item.visible
        ).length;

        return {
            pageTitle: document.title,

            theme: {
                html: document.documentElement.getAttribute(
                    "data-theme"
                ),
                body: document.body.getAttribute(
                    "data-theme"
                ),
                savedPreference: localStorage.getItem("theme")
            },

            viewport: {
                innerWidth: window.innerWidth,
                innerHeight: window.innerHeight,
                outerWidth: window.outerWidth,
                outerHeight: window.outerHeight,
                devicePixelRatio: window.devicePixelRatio,

                screenWidth: window.screen.width,
                screenHeight: window.screen.height,

                scrollX: window.scrollX,
                scrollY: window.scrollY
            },

            documentMetrics: {
                documentWidth:
                    document.documentElement.scrollWidth,
                documentHeight:
                    document.documentElement.scrollHeight,

                bodyWidth:
                    document.body.scrollWidth,
                bodyHeight:
                    document.body.scrollHeight,

                totalElementCount: elementRecords.length,
                visibleElementCount: visibleCount
            },

            stylesheets,
            elements: elementRecords
        };
    });
}

async function analyseConfiguration(browser, pageConfig, theme) {

    const context = await browser.newContext({
        viewport: VIEWPORT,
        screen: SCREEN,
        deviceScaleFactor: DEVICE_SCALE_FACTOR,
        isMobile: false,
        hasTouch: false
    });

    // Set the theme before application scripts execute.
    await context.addInitScript(
        desiredTheme => {
            try {
                localStorage.setItem("theme", desiredTheme);
            } catch (error) {
                // Ignore storage access on the initial blank page.
            }
        },
        theme
    );

    const page = await context.newPage();

    const pageErrors = [];
    const failedRequests = [];
    const httpErrors = [];

    page.on("pageerror", error => {
        pageErrors.push(error.message);
    });

    page.on("requestfailed", request => {
        failedRequests.push({
            url: request.url(),
            error: request.failure()
                ? request.failure().errorText
                : "Unknown request failure"
        });
    });

    page.on("response", response => {
        if (response.status() >= 400) {
            httpErrors.push({
                url: response.url(),
                status: response.status()
            });
        }
    });

    const url = new URL(
        pageConfig.route,
        BASE_URL
    ).href;

    try {

        console.log(
            `\nOpening ${pageConfig.pageId} (${theme})`
        );

        const response = await page.goto(url, {
            waitUntil: "domcontentloaded",
            timeout: 60000
        });

        if (!response || response.status() >= 400) {
            throw new Error(
                `Page navigation failed. HTTP status: ${
                    response ? response.status() : "No response"
                }`
            );
        }

        // Wait for fonts and initial layout to settle.
        await page.evaluate(async () => {

            if (document.fonts) {
                await Promise.race([
                    document.fonts.ready,
                    new Promise(resolve =>
                        setTimeout(resolve, 7000)
                    )
                ]);
            }

            await new Promise(resolve =>
                requestAnimationFrame(() =>
                    requestAnimationFrame(resolve)
                )
            );
        });

        await page.waitForTimeout(500);

        const analysis = await inspectRenderedPage(page);

        const themeApplied =
            analysis.theme.body === theme;

        const outputDirectory = path.join(
            OUTPUT_DIRECTORY,
            `${pageConfig.pageId}-${theme}`
        );

        await fs.mkdir(outputDirectory, {
            recursive: true
        });

        const screenshotPath = path.join(
            outputDirectory,
            "page-viewport.png"
        );

        await page.screenshot({
            path: screenshotPath,
            fullPage: false
        });

        const report = {
            generatedAt: new Date().toISOString(),

            analyzer: {
                name: "EXCEL YOU Browser Layout Analyzer",
                version: "1.0",
                browser: "Google Chrome",
                browserVersion: browser.version()
            },

            page: {
                pageId: pageConfig.pageId,
                route: pageConfig.route,
                url,
                httpStatus: response.status()
            },

            requestedTheme: theme,
            themeApplied,

            configuredMasterViewport: {
                width: VIEWPORT.width,
                height: VIEWPORT.height,
                deviceScaleFactor: DEVICE_SCALE_FACTOR
            },

            analysis,

            screenshot: screenshotPath,

            runtimeIssues: {
                pageErrors,
                failedRequests,
                httpErrors
            }
        };

        const reportPath = path.join(
            outputDirectory,
            "layout-analysis.json"
        );

        await fs.writeFile(
            reportPath,
            JSON.stringify(report, null, 2) + "\n",
            "utf8"
        );

        console.log("Theme applied:", themeApplied);
        console.log(
            "Elements:",
            analysis.documentMetrics.totalElementCount
        );
        console.log(
            "Visible elements:",
            analysis.documentMetrics.visibleElementCount
        );
        console.log(
            "Stylesheets:",
            analysis.stylesheets.length
        );
        console.log("Report saved:", reportPath);
        console.log("Screenshot saved:", screenshotPath);

        return report;

    } finally {
        await context.close();
    }
}

async function main() {

    await fs.mkdir(OUTPUT_DIRECTORY, {
        recursive: true
    });

    const browser = await chromium.launch({
        channel: "chrome",
        headless: true
    });

    try {

        console.log("======================================");
        console.log("EXCEL YOU BROWSER LAYOUT ANALYZER");
        console.log("Chrome version:", browser.version());
        console.log("Viewport:", VIEWPORT);
        console.log("======================================");

        const results = [];

        for (const pageConfig of PAGES) {

            for (const theme of pageConfig.themes) {

                const result = await analyseConfiguration(
                    browser,
                    pageConfig,
                    theme
                );

                results.push({
                    pageId: pageConfig.pageId,
                    theme,
                    themeApplied: result.themeApplied,
                    elements:
                        result.analysis.documentMetrics.totalElementCount,
                    visibleElements:
                        result.analysis.documentMetrics.visibleElementCount,
                    runtimeErrors:
                        result.runtimeIssues.pageErrors.length,
                    httpErrors:
                        result.runtimeIssues.httpErrors.length
                });
            }
        }

        const summaryPath = path.join(
            OUTPUT_DIRECTORY,
            "analysis-summary.json"
        );

        await fs.writeFile(
            summaryPath,
            JSON.stringify({
                generatedAt: new Date().toISOString(),
                configurations: results
            }, null, 2) + "\n",
            "utf8"
        );

        console.log("\n======================================");
        console.log("BROWSER ANALYSIS COMPLETED");
        console.log("======================================");

        console.table(results);

        console.log("Summary saved:", summaryPath);

    } finally {
        await browser.close();
    }
}

main().catch(error => {
    console.error("\nBROWSER ANALYSIS FAILED:");
    console.error(error);
    process.exitCode = 1;
});
