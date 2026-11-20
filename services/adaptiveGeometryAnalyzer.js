
const fs = require("fs/promises");
const path = require("path");

const PROJECT_ROOT = path.join(__dirname, "..");

const INPUT_DIRECTORY = path.join(
    PROJECT_ROOT,
    "Adaptive-System",
    "Layout-Analysis"
);

const OUTPUT_DIRECTORY = path.join(
    PROJECT_ROOT,
    "Adaptive-System",
    "Geometry-Analysis"
);

const ANALYSIS_FOLDERS = [
    "login-dark",
    "login-light",
    "signup-dark",
    "signup-light"
];

const NON_VISUAL_TAGS = new Set([
    "script",
    "style",
    "meta",
    "link",
    "title",
    "head",
    "noscript",
    "template"
]);

const ALIGNMENT_TOLERANCE = 4;

function number(value, fallback = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function parsePixels(value) {
    if (typeof value === "number") {
        return value;
    }

    if (typeof value !== "string") {
        return null;
    }

    const match = value.match(/^(-?\d+(?:\.\d+)?)px$/);

    return match ? Number(match[1]) : null;
}

function getRectangle(element) {
    const rect = element.rectangle || {};

    return {
        x: number(rect.x),
        y: number(rect.y),
        documentX: number(rect.documentX),
        documentY: number(rect.documentY),
        width: number(rect.width),
        height: number(rect.height),
        top: number(rect.top),
        right: number(rect.right),
        bottom: number(rect.bottom),
        left: number(rect.left)
    };
}

function classifyElement(element) {
    const tag = (element.tag || "").toLowerCase();
    const computed = element.computed || {};
    const display = computed.display || "unknown";
    const position = computed.position || "static";

    if (tag === "html") return "page-root";
    if (tag === "body") return "page-body";

    if (NON_VISUAL_TAGS.has(tag)) {
        return "non-visual";
    }

    if (
        tag === "form" ||
        tag === "input" ||
        tag === "button" ||
        tag === "select" ||
        tag === "textarea" ||
        tag === "label"
    ) {
        return "interactive";
    }

    if (
        ["img", "video", "canvas", "svg", "picture"].includes(tag)
    ) {
        return "media";
    }

    if (display === "flex" || display === "inline-flex") {
        return "flex-container";
    }

    if (display === "grid" || display === "inline-grid") {
        return "grid-container";
    }

    if (position === "fixed" || position === "sticky") {
        return "viewport-positioned";
    }

    if (position === "absolute" || position === "relative") {
        return "positioned-element";
    }

    if (["h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "a"].includes(tag)) {
        return "text-content";
    }

    if (element.childElementCount > 0) {
        return "layout-container";
    }

    return "content-element";
}

function getLayoutMode(computed = {}) {
    const display = computed.display || "unknown";
    const position = computed.position || "static";

    if (display === "none") return "not-rendered";

    if (position === "fixed") return "fixed-positioning";
    if (position === "absolute") return "absolute-positioning";
    if (position === "sticky") return "sticky-positioning";

    if (display === "flex" || display === "inline-flex") {
        return "flexbox";
    }

    if (display === "grid" || display === "inline-grid") {
        return "grid";
    }

    if (position === "relative") return "relative-positioning";

    return "normal-flow";
}

function getParentGeometry(element, elementMap) {
    if (!element.parentSelector) {
        return null;
    }

    const parent = elementMap.get(element.parentSelector);

    if (!parent) {
        return null;
    }

    const parentRect = getRectangle(parent);

    return {
        selector: parent.selector,
        tag: parent.tag,
        rectangle: parentRect
    };
}

function analyzeElement(element, elementMap, viewport) {
    const rectangle = getRectangle(element);
    const computed = element.computed || {};

    const parent = getParentGeometry(element, elementMap);

    const hasArea =
        rectangle.width > 0 &&
        rectangle.height > 0;

    const isNonVisual = NON_VISUAL_TAGS.has(
        (element.tag || "").toLowerCase()
    );

    const isRenderable =
        element.visible === true &&
        hasArea &&
        computed.display !== "none" &&
        computed.visibility !== "hidden" &&
        !isNonVisual;

    const parentRectangle = parent
        ? parent.rectangle
        : null;

    const relativeToParent = parentRectangle
        ? {
            x: rectangle.x - parentRectangle.x,
            y: rectangle.y - parentRectangle.y,
            right: parentRectangle.right - rectangle.right,
            bottom: parentRectangle.bottom - rectangle.bottom
        }
        : null;

    const aspectRatio = rectangle.height > 0
        ? Number((rectangle.width / rectangle.height).toFixed(4))
        : null;

    return {
        index: element.index,
        tag: element.tag,
        selector: element.selector,
        parentSelector: element.parentSelector,
        attributes: element.attributes || {},

        classification: classifyElement(element),

        visibility: {
            visible: element.visible,
            inViewport: element.inViewport,
            hasArea,
            isRenderable
        },

        hierarchy: {
            childElementCount: element.childElementCount,
            parent
        },

        geometry: {
            ...rectangle,
            centerX: rectangle.x + rectangle.width / 2,
            centerY: rectangle.y + rectangle.height / 2,
            aspectRatio,
            relativeToParent,
            distanceFromViewport: {
                left: rectangle.left,
                top: rectangle.top,
                right: viewport.innerWidth - rectangle.right,
                bottom: viewport.innerHeight - rectangle.bottom
            }
        },

        layout: {
            display: computed.display,
            position: computed.position,
            layoutMode: getLayoutMode(computed),
            boxSizing: computed.boxSizing,

            width: computed.width,
            height: computed.height,
            minWidth: computed.minWidth,
            maxWidth: computed.maxWidth,
            minHeight: computed.minHeight,
            maxHeight: computed.maxHeight,

            margins: {
                top: computed.marginTop,
                right: computed.marginRight,
                bottom: computed.marginBottom,
                left: computed.marginLeft
            },

            padding: {
                top: computed.paddingTop,
                right: computed.paddingRight,
                bottom: computed.paddingBottom,
                left: computed.paddingLeft
            },

            flex: {
                direction: computed.flexDirection,
                wrap: computed.flexWrap,
                grow: computed.flexGrow,
                shrink: computed.flexShrink,
                basis: computed.flexBasis,
                alignItems: computed.alignItems,
                alignSelf: computed.alignSelf,
                justifyContent: computed.justifyContent,
                gap: computed.gap,
                rowGap: computed.rowGap,
                columnGap: computed.columnGap
            },

            grid: {
                columns: computed.gridTemplateColumns,
                rows: computed.gridTemplateRows
            },

            overflow: {
                general: computed.overflow,
                x: computed.overflowX,
                y: computed.overflowY
            },

            transform: computed.transform,
            zIndex: computed.zIndex
        }
    };
}

function rectanglesOverlap(a, b) {
    return (
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top
    );
}

function analyzeSiblingRelationships(elements) {
    const groups = new Map();

    for (const element of elements) {
        if (!element.visibility.isRenderable || !element.parentSelector) {
            continue;
        }

        if (!groups.has(element.parentSelector)) {
            groups.set(element.parentSelector, []);
        }

        groups.get(element.parentSelector).push(element);
    }

    const relationships = [];

    for (const [parentSelector, siblings] of groups) {
        for (let i = 0; i < siblings.length; i++) {
            for (let j = i + 1; j < siblings.length; j++) {
                const first = siblings[i].geometry;
                const second = siblings[j].geometry;

                const verticalOverlap =
                    Math.min(first.bottom, second.bottom) -
                    Math.max(first.top, second.top);

                const horizontalOverlap =
                    Math.min(first.right, second.right) -
                    Math.max(first.left, second.left);

                const sameRow =
                    Math.abs(first.centerY - second.centerY) <=
                    ALIGNMENT_TOLERANCE;

                const sameColumn =
                    Math.abs(first.centerX - second.centerX) <=
                    ALIGNMENT_TOLERANCE;

                const overlap = rectanglesOverlap(first, second);

                let relationship = null;
                let gap = null;

                if (overlap) {
                    relationship = "overlap";
                } else if (sameRow) {
                    relationship = "same-row";
                    gap = Math.max(
                        first.left,
                        second.left
                    ) - Math.min(
                        first.right,
                        second.right
                    );
                } else if (sameColumn) {
                    relationship = "same-column";
                    gap = Math.max(
                        first.top,
                        second.top
                    ) - Math.min(
                        first.bottom,
                        second.bottom
                    );
                } else if (verticalOverlap > 0) {
                    relationship = "horizontal-neighbors";
                    gap = Math.max(
                        first.left,
                        second.left
                    ) - Math.min(
                        first.right,
                        second.right
                    );
                } else if (horizontalOverlap > 0) {
                    relationship = "vertical-neighbors";
                    gap = Math.max(
                        first.top,
                        second.top
                    ) - Math.min(
                        first.bottom,
                        second.bottom
                    );
                }

                if (relationship) {
                    relationships.push({
                        parentSelector,
                        firstSelector: siblings[i].selector,
                        secondSelector: siblings[j].selector,
                        relationship,
                        gap: gap === null
                            ? null
                            : Number(Math.max(0, gap).toFixed(2))
                    });
                }
            }
        }
    }

    return relationships;
}

function buildSummary(elements, relationships) {
    const countBy = (key) => {
        const counts = {};

        for (const element of elements) {
            const value = key(element);
            counts[value] = (counts[value] || 0) + 1;
        }

        return counts;
    };

    return {
        totalElements: elements.length,

        visibleElements: elements.filter(
            element => element.visibility.visible
        ).length,

        renderableElements: elements.filter(
            element => element.visibility.isRenderable
        ).length,

        hiddenElements: elements.filter(
            element => !element.visibility.visible
        ).length,

        elementsByClassification: countBy(
            element => element.classification
        ),

        elementsByLayoutMode: countBy(
            element => element.layout.layoutMode
        ),

        siblingRelationshipCount: relationships.length,

        relationshipTypes: relationships.reduce((counts, item) => {
            counts[item.relationship] =
                (counts[item.relationship] || 0) + 1;

            return counts;
        }, {})
    };
}

async function analyzeFolder(folderName) {
    const inputFile = path.join(
        INPUT_DIRECTORY,
        folderName,
        "layout-analysis.json"
    );

    const outputFolder = path.join(
        OUTPUT_DIRECTORY,
        folderName
    );

    const outputFile = path.join(
        outputFolder,
        "geometry-analysis.json"
    );

    const rawContent = await fs.readFile(inputFile, "utf8");

    const report = JSON.parse(
        rawContent.replace(/^\uFEFF/, "")
    );

    if (
        !report.analysis ||
        !Array.isArray(report.analysis.elements)
    ) {
        throw new Error(
            `Invalid browser analysis structure: ${folderName}`
        );
    }

    const viewport = report.analysis.viewport || {};

    const elementMap = new Map(
        report.analysis.elements.map(element => [
            element.selector,
            element
        ])
    );

    const elements = report.analysis.elements.map(element =>
        analyzeElement(element, elementMap, viewport)
    );

    const relationships =
        analyzeSiblingRelationships(elements);

    const result = {
        schemaVersion: "1.0",

        generatedAt: new Date().toISOString(),

        source: {
            folder: folderName,
            file: inputFile
        },

        page: report.page || null,

        theme: folderName.endsWith("-dark")
            ? "dark"
            : "light",

        masterViewport: report.configuredMasterViewport || null,

        actualViewport: viewport,

        documentMetrics: report.analysis.documentMetrics || null,

        summary: buildSummary(elements, relationships),

        elements,

        spatialRelationships: relationships
    };

    await fs.mkdir(outputFolder, { recursive: true });

    await fs.writeFile(
        outputFile,
        JSON.stringify(result, null, 2),
        "utf8"
    );

    return {
        folder: folderName,
        outputFile,
        summary: result.summary
    };
}

async function runGeometryAnalysis() {
    console.log("\nEXCEL YOU GEOMETRY ANALYZER");
    console.log("===========================\n");

    const results = [];

    for (const folderName of ANALYSIS_FOLDERS) {
        console.log(`Analyzing: ${folderName}`);

        try {
            const result = await analyzeFolder(folderName);

            results.push(result);

            console.log(
                `  Elements: ${result.summary.totalElements}`
            );

            console.log(
                `  Renderable: ${result.summary.renderableElements}`
            );

            console.log(
                `  Relationships: ${result.summary.siblingRelationshipCount}`
            );

            console.log("  Status: SUCCESS\n");
        } catch (error) {
            console.error(
                `  Status: FAILED - ${error.message}\n`
            );

            results.push({
                folder: folderName,
                status: "failed",
                error: error.message
            });
        }
    }

    await fs.mkdir(OUTPUT_DIRECTORY, { recursive: true });

    const summaryFile = path.join(
        OUTPUT_DIRECTORY,
        "geometry-analysis-summary.json"
    );

    await fs.writeFile(
        summaryFile,
        JSON.stringify({
            generatedAt: new Date().toISOString(),
            processedFolders: results.length,
            successfulFolders: results.filter(
                result => !result.error
            ).length,
            failedFolders: results.filter(
                result => result.error
            ).length,
            results
        }, null, 2),
        "utf8"
    );

    console.log("===========================");
    console.log("GEOMETRY ANALYSIS FINISHED");
    console.log(`Summary: ${summaryFile}`);

    if (results.some(result => result.error)) {
        process.exitCode = 1;
    }
}

if (require.main === module) {
    runGeometryAnalysis().catch(error => {
        console.error("Geometry analyzer failed:", error);
        process.exitCode = 1;
    });
}

module.exports = {
    runGeometryAnalysis,
    analyzeFolder,
    classifyElement,
    getLayoutMode
};
