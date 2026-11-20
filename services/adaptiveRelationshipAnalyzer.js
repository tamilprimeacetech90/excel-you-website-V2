const fs = require("fs/promises");
const path = require("path");

const ROOT_DIRECTORY = path.join(__dirname, "..");

const INPUT_DIRECTORY = path.join(
    ROOT_DIRECTORY,
    "Adaptive-System",
    "Geometry-Analysis"
);

const OUTPUT_DIRECTORY = path.join(
    ROOT_DIRECTORY,
    "Adaptive-System",
    "Relationship-Analysis"
);

const PAGE_THEMES = [
    { pageId: "login", theme: "dark" },
    { pageId: "login", theme: "light" },
    { pageId: "signup", theme: "dark" },
    { pageId: "signup", theme: "light" }
];

function getClassList(element) {
    const value = element?.attributes?.class || "";

    return String(value)
        .split(/\s+/)
        .filter(Boolean);
}

function getElementId(element) {
    return element?.attributes?.id || "";
}

function getGeometry(element) {
    const geometry = element?.geometry || {};
    const rectangle = geometry.rectangle || element?.rectangle || {};

    function readNumber(...values) {
        for (const value of values) {
            const number = Number(value);

            if (Number.isFinite(number)) {
                return number;
            }
        }

        return null;
    }

    return {
        x: readNumber(
            geometry.x,
            rectangle.x,
            rectangle.left
        ),

        y: readNumber(
            geometry.y,
            rectangle.y,
            rectangle.top
        ),

        width: readNumber(
            geometry.width,
            rectangle.width
        ),

        height: readNumber(
            geometry.height,
            rectangle.height
        )
    };
}

function isRenderable(element) {
    if (typeof element?.visibility?.isRenderable === "boolean") {
        return element.visibility.isRenderable;
    }

    if (typeof element?.visible === "boolean") {
        return element.visible;
    }

    return true;
}

function getElementName(element) {
    const id = getElementId(element);
    const classes = getClassList(element);

    if (id) {
        return `#${id}`;
    }

    if (classes.length > 0) {
        return `.${classes.join(".")}`;
    }

    return element?.tag || "unknown";
}


function getFunctionalType(element) {
    const id = getElementId(element).toLowerCase();
    const classes = getClassList(element).map(value => value.toLowerCase());
    const tag = String(element?.tag || "").toLowerCase();

    const hasClass = name => classes.includes(name);

    // Main forms
    if (
        tag === "form" &&
        (id === "loginform" || id === "signupform")
    ) {
        return "form";
    }

    // Form field groups
    if (hasClass("input-group")) {
        return hasClass("password-wrapper")
            ? "password-field-group"
            : "form-field-group";
    }

    if (hasClass("password-wrapper")) {
        return "password-field-group";
    }

    // Form controls
    if (tag === "input") {
        return "form-input";
    }

    if (tag === "label") {
        return "form-label";
    }

    if (hasClass("password-toggle")) {
        return "password-visibility-control";
    }

  // Header login link
if (tag === "a" && hasClass("login-btn")) {
    return "navigation-link";
}

// Actual form submit buttons
if (
    tag === "button" &&
    (hasClass("login-btn") || hasClass("signup-btn"))
) {
    return "form-submit-button";
}

    // Social authentication
    if (hasClass("social-login")) {
        return "social-login-group";
    }

    if (hasClass("social-divider")) {
        return "social-divider";
    }

    if (hasClass("social-btn")) {
        return "social-provider-button";
    }

    // Main page layout
    if (hasClass("login-wrapper") || hasClass("signup-wrapper")) {
        return "main-page-layout";
    }

    if (hasClass("left-panel")) {
        return "left-panel";
    }

    if (hasClass("center-panel")) {
        return "center-panel";
    }

    if (hasClass("right-panel") || hasClass("signup-right")) {
        return "right-panel";
    }

    // Navigation
    if (hasClass("topbar")) {
        return "top-navigation-bar";
    }

    if (hasClass("nav-links") || tag === "nav") {
        return "navigation";
    }

    // Hero and feature components
    if (hasClass("immortal-card")) {
        return "hero-card";
    }

    if (hasClass("hero-top")) {
        return "hero-content";
    }

    if (hasClass("feature-grid")) {
        return "feature-grid";
    }

    if (hasClass("feature-card")) {
        return "feature-card";
    }

    if (hasClass("avatar-container")) {
        return "avatar-container";
    }

    // Ordinary content classification
    if (tag === "img" || tag === "video" || tag === "picture") {
        return "media";
    }

    if (tag === "i" || tag === "svg") {
        return "icon";
    }

    if (tag === "span" || tag === "p" || tag === "h1" ||
        tag === "h2" || tag === "h3" || tag === "h4") {
        return "text-content";
    }

    // Do not classify every descendant of a form as a form.
    return null;
}



function buildElementMap(elements) {
    const map = new Map();

    for (const element of elements) {
        if (element.selector) {
            map.set(element.selector, element);
        }
    }

    return map;
}

function buildParentChildRelationships(elements, elementMap) {
    const relationships = [];

    for (const child of elements) {
        const parentSelector = child.parentSelector;

        if (!parentSelector) {
            continue;
        }

        const parent = elementMap.get(parentSelector);

        if (!parent) {
            continue;
        }

        relationships.push({
            type: "parent-child",
            parent: parent.selector,
            child: child.selector,
            evidence: "DOM parentSelector",
            confidence: "high",
            confidenceScore: 1
        });
    }

    return relationships;
}

function buildFunctionalGroups(elements) {
    const groups = [];

    const groupCandidates = elements.filter(element => {
        return getFunctionalType(element) !== null;
    });

    for (const container of groupCandidates) {
        const functionalType = getFunctionalType(container);
        const containerSelector = container.selector;

      

const hasAncestor = element => {
    let parentSelector = element.parentSelector;
    const visited = new Set();

    while (parentSelector && !visited.has(parentSelector)) {
        if (parentSelector === containerSelector) {
            return true;
        }

        visited.add(parentSelector);

        const parentElement = elements.find(
            candidate => candidate.selector === parentSelector
        );

        if (!parentElement) {
            break;
        }

        parentSelector = parentElement.parentSelector;
    }

    return false;
};

const descendants = elements.filter(element => {
    if (!element.selector || element.selector === containerSelector) {
        return false;
    }

    return element.parentSelector === containerSelector ||
        element.selector.startsWith(
            `${containerSelector} > `
        ) || element.selector.startsWith(
            `${containerSelector} `
        ) || hasAncestor(element);
});



        const members = [
            container.selector,
            ...descendants.map(element => element.selector)
        ];

        groups.push({
            groupId: `${functionalType}-${container.index}`,
            type: functionalType,
            name: getElementName(container),
            rootSelector: container.selector,
            parentSelector: container.parentSelector || null,
            memberCount: members.length,
            members,
            evidence: "DOM attributes, element type and selector hierarchy",
            confidence: "medium",
            confidenceScore: 0.85
        });
    }

    return groups;
}

function buildFormDependencies(elements) {
    const relationships = [];

    const formContainers = elements.filter(element => {
        return element.tag === "form";
    });

    for (const form of formContainers) {
        const formDescendants = elements.filter(element => {
            return element.selector &&
                element.selector.startsWith(`${form.selector} > `);
        });

        const fieldGroups = formDescendants.filter(element => {
            return getClassList(element).includes("input-group");
        });

        for (const group of fieldGroups) {
            const children = elements.filter(element => {
                return element.parentSelector === group.selector;
            });

            const input = children.find(element => element.tag === "input");
            const label = children.find(element => element.tag === "label");
            const toggle = children.find(element => {
                return getClassList(element).includes("password-toggle");
            });

            if (input) {
                relationships.push({
                    type: "form-field-control",
                    group: group.selector,
                    input: input.selector,
                    label: label?.selector || null,
                    evidence: "Input and label share the same input-group container",
                    confidence: "high",
                    confidenceScore: 1
                });
            }

            if (toggle) {
                relationships.push({
                    type: "password-control-dependency",
                    group: group.selector,
                    input: input?.selector || null,
                    toggle: toggle.selector,
                    evidence: "Password toggle is inside the password field group",
                    confidence: "high",
                    confidenceScore: 1
                });
            }
        }

        const directChildren = elements.filter(element => {
            return element.parentSelector === form.selector;
        });

        const submitButton = directChildren.find(element => {
            return element.tag === "button" &&
                element.attributes?.type === "submit";
        });

        const socialLogin = directChildren.find(element => {
            return getClassList(element).includes("social-login");
        });

        if (submitButton) {
            relationships.push({
                type: "form-submit-dependency",
                form: form.selector,
                submitButton: submitButton.selector,
                evidence: "Submit button is a direct child of the form",
                confidence: "high",
                confidenceScore: 1
            });
        }

        if (socialLogin) {
            relationships.push({
                type: "form-social-login-dependency",
                form: form.selector,
                socialLogin: socialLogin.selector,
                evidence: "Social login section is a direct child of the form",
                confidence: "high",
                confidenceScore: 1
            });
        }
    }

    return relationships;
}

function buildSiblingGeometryRelationships(elements) {
    const relationships = [];
    const parentGroups = new Map();

    for (const element of elements) {
        if (!element.parentSelector || !isRenderable(element)) {
            continue;
        }

        if (!parentGroups.has(element.parentSelector)) {
            parentGroups.set(element.parentSelector, []);
        }

        parentGroups.get(element.parentSelector).push(element);
    }

    for (const [parentSelector, siblings] of parentGroups.entries()) {
        for (let i = 0; i < siblings.length; i++) {
            for (let j = i + 1; j < siblings.length; j++) {
                const first = siblings[i];
                const second = siblings[j];

                const a = getGeometry(first);
                const b = getGeometry(second);

                if (
                    a.x === null || a.y === null ||
                    a.width === null || a.height === null ||
                    b.x === null || b.y === null ||
                    b.width === null || b.height === null
                ) {
                    continue;
                }

                const horizontalOverlap =
                    a.x < b.x + b.width &&
                    a.x + a.width > b.x;

                const verticalOverlap =
                    a.y < b.y + b.height &&
                    a.y + a.height > b.y;

                const sameRow =
                    Math.abs(a.y - b.y) <= 8;

                const sameColumn =
                    Math.abs(a.x - b.x) <= 8;

                let type = null;

                if (horizontalOverlap && verticalOverlap) {
                    type = "geometric-overlap";
                } else if (sameRow) {
                    type = "same-row";
                } else if (sameColumn) {
                    type = "same-column";
                }

                if (!type) {
                    continue;
                }

                relationships.push({
                    type,
                    parent: parentSelector,
                    first: first.selector,
                    second: second.selector,
                    evidence: "Measured element rectangles",
                    confidence: "inferred",
                    confidenceScore: 0.65
                });
            }
        }
    }

    return relationships;
}

function buildLayoutDependencies(elements) {
    const relationships = [];

    for (const element of elements) {
        const classes = getClassList(element);
        const classification = element.classification;

        const isLayoutContainer =
            classification === "flex-container" ||
            classification === "grid-container" ||
            classes.includes("input-group") ||
            classes.includes("feature-grid") ||
            classes.includes("social-login");

        if (!isLayoutContainer) {
            continue;
        }

        const children = elements.filter(child => {
            return child.parentSelector === element.selector;
        });

        if (children.length === 0) {
            continue;
        }

        relationships.push({
            type: "layout-container-dependency",
            container: element.selector,
            children: children.map(child => child.selector),
            childCount: children.length,
            layoutClassification: classification || "semantic-container",
            evidence: "Direct DOM children of a layout container",
            confidence: "high",
            confidenceScore: 0.95
        });
    }

    return relationships;
}

function buildThemeComparison(darkElements, lightElements) {
    const lightMap = buildElementMap(lightElements);

    const comparisons = [];
    const missingInLight = [];
    const missingInDark = [];

    for (const darkElement of darkElements) {
        const lightElement = lightMap.get(darkElement.selector);

        if (!lightElement) {
            missingInLight.push(darkElement.selector);
            continue;
        }

        const darkRect = getGeometry(darkElement);
        const lightRect = getGeometry(lightElement);

        const differences = {};

        for (const key of ["x", "y", "width", "height"]) {
            if (
                darkRect[key] !== null &&
                lightRect[key] !== null
            ) {
                differences[key] = Number(
                    (lightRect[key] - darkRect[key]).toFixed(2)
                );
            }
        }

        comparisons.push({
            selector: darkElement.selector,
            dark: darkRect,
            light: lightRect,
            differences
        });
    }

    const darkSelectors = new Set(
        darkElements.map(element => element.selector)
    );

    for (const lightElement of lightElements) {
        if (!darkSelectors.has(lightElement.selector)) {
            missingInDark.push(lightElement.selector);
        }
    }

    return {
        matchedElementCount: comparisons.length,
        missingInLight,
        missingInDark,
        geometryComparisons: comparisons
    };
}

async function readGeometryReport(pageId, theme) {
    const reportPath = path.join(
        INPUT_DIRECTORY,
        `${pageId}-${theme}`,
        "geometry-analysis.json"
    );

    const content = await fs.readFile(reportPath, "utf8");
    const report = JSON.parse(content.replace(/^\uFEFF/, ""));

    if (!Array.isArray(report.elements)) {
        throw new Error(
            `Invalid geometry report: elements array missing in ${pageId}-${theme}`
        );
    }

    return report;
}

async function analyzePageTheme(pageId, theme) {
    console.log(`Analyzing relationships: ${pageId}-${theme}`);

    const report = await readGeometryReport(pageId, theme);
    const elements = report.elements;

    const elementMap = buildElementMap(elements);

    const parentChild = buildParentChildRelationships(
        elements,
        elementMap
    );

    const functionalGroups = buildFunctionalGroups(elements);

    const formDependencies = buildFormDependencies(elements);

    const siblingGeometry = buildSiblingGeometryRelationships(elements);

    const layoutDependencies = buildLayoutDependencies(elements);

    const allRelationships = [
        ...parentChild,
        ...formDependencies,
        ...siblingGeometry,
        ...layoutDependencies
    ];

    const result = {
        pageId,
        theme,
        generatedAt: new Date().toISOString(),

        source: {
            report: `Geometry-Analysis/${pageId}-${theme}/geometry-analysis.json`,
            elementCount: elements.length
        },

        summary: {
            elementCount: elements.length,
            functionalGroupCount: functionalGroups.length,
            parentChildRelationshipCount: parentChild.length,
            formDependencyCount: formDependencies.length,
            geometricRelationshipCount: siblingGeometry.length,
            layoutDependencyCount: layoutDependencies.length,
            totalRelationshipCount: allRelationships.length
        },

        functionalGroups,
        relationships: {
            parentChild,
            formDependencies,
            siblingGeometry,
            layoutDependencies,
            all: allRelationships
        }
    };

    const outputFolder = path.join(
        OUTPUT_DIRECTORY,
        `${pageId}-${theme}`
    );

    await fs.mkdir(outputFolder, { recursive: true });

    await fs.writeFile(
        path.join(outputFolder, "relationship-analysis.json"),
        JSON.stringify(result, null, 2),
        "utf8"
    );

    console.log(
        `  Elements: ${elements.length} | Groups: ${functionalGroups.length} | Relationships: ${allRelationships.length}`
    );

    return result;
}

async function runRelationshipAnalysis() {
    await fs.mkdir(OUTPUT_DIRECTORY, { recursive: true });

    const results = [];

    for (const item of PAGE_THEMES) {
        const result = await analyzePageTheme(
            item.pageId,
            item.theme
        );

        results.push(result);
    }

    const pageComparisons = [];

    for (const pageId of ["login", "signup"]) {
        const dark = results.find(result => {
            return result.pageId === pageId && result.theme === "dark";
        });

        const light = results.find(result => {
            return result.pageId === pageId && result.theme === "light";
        });

        if (!dark || !light) {
            continue;
        }

        const darkReport = await readGeometryReport(pageId, "dark");
        const lightReport = await readGeometryReport(pageId, "light");

        pageComparisons.push({
            pageId,
            darkLightComparison: buildThemeComparison(
                darkReport.elements,
                lightReport.elements
            )
        });
    }

    const summary = {
        generatedAt: new Date().toISOString(),

        pagesAnalyzed: results.length,

        totalElements: results.reduce(
            (total, result) => total + result.summary.elementCount,
            0
        ),

        totalFunctionalGroups: results.reduce(
            (total, result) => total + result.summary.functionalGroupCount,
            0
        ),

        totalRelationships: results.reduce(
            (total, result) => total + result.summary.totalRelationshipCount,
            0
        ),

        pageResults: results.map(result => ({
            pageId: result.pageId,
            theme: result.theme,
            ...result.summary
        })),

        themeComparisons: pageComparisons
    };

    await fs.writeFile(
        path.join(OUTPUT_DIRECTORY, "relationship-analysis-summary.json"),
        JSON.stringify(summary, null, 2),
        "utf8"
    );

    console.log("\nRELATIONSHIP ANALYSIS COMPLETED");
    console.log("--------------------------------");
    console.log(`Pages analyzed: ${summary.pagesAnalyzed}`);
    console.log(`Functional groups: ${summary.totalFunctionalGroups}`);
    console.log(`Relationships: ${summary.totalRelationships}`);
    console.log(
        `Summary: ${path.join(OUTPUT_DIRECTORY, "relationship-analysis-summary.json")}`
    );
}

runRelationshipAnalysis().catch(error => {
    console.error("\nRELATIONSHIP ANALYSIS FAILED");
    console.error(error.stack || error.message);
    process.exitCode = 1;
});