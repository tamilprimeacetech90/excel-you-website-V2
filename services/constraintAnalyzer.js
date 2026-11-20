
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SYSTEM_DIR = path.join(ROOT, "Adaptive-System");

const PAGES = ["login", "signup"];
const THEMES = ["dark", "light"];

const GEOMETRY_DIR = path.join(SYSTEM_DIR, "Geometry-Analysis");
const RELATIONSHIP_DIR = path.join(SYSTEM_DIR, "Relationship-Analysis");
const OUTPUT_DIR = path.join(SYSTEM_DIR, "Constraint-Analysis");

const CATEGORIES = [
    "structural",
    "functional",
    "alignment",
    "spacing",
    "sizing",
    "positioning",
    "themeSpecific",
    "responsiveCandidates"
];

function readJson(filePath) {
    if (!fs.existsSync(filePath)) {
        throw new Error(`Required report not found: ${filePath}`);
    }

    return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function ensureDirectory(directory) {
    fs.mkdirSync(directory, { recursive: true });
}

function getConfidence(source) {
    return {
        level: source?.confidence || "unknown",
        score: Number.isFinite(source?.confidenceScore)
            ? source.confidenceScore
            : null
    };
}

function getElementMeasurements(element) {
    const geometry = element.geometry || {};
    const layout = element.layout || {};

    return {
        x: geometry.x ?? null,
        y: geometry.y ?? null,
        width: geometry.width ?? null,
        height: geometry.height ?? null,
        top: geometry.top ?? null,
        right: geometry.right ?? null,
        bottom: geometry.bottom ?? null,
        left: geometry.left ?? null,
        centerX: geometry.centerX ?? null,
        centerY: geometry.centerY ?? null,
        display: layout.display ?? null,
        position: layout.position ?? null,
        layoutMode: layout.layoutMode ?? null,
        boxSizing: layout.boxSizing ?? null,
        flexDirection: layout.flexDirection ?? null,
        flexWrap: layout.flexWrap ?? null,
        justifyContent: layout.justifyContent ?? null,
        alignItems: layout.alignItems ?? null,
        gridTemplateColumns: layout.gridTemplateColumns ?? null,
        gridTemplateRows: layout.gridTemplateRows ?? null,
        gap: layout.gap ?? null,
        rowGap: layout.rowGap ?? null,
        columnGap: layout.columnGap ?? null,
        margin: layout.margin ?? null,
        padding: layout.padding ?? null,
        minWidth: layout.minWidth ?? null,
        maxWidth: layout.maxWidth ?? null,
        minHeight: layout.minHeight ?? null,
        maxHeight: layout.maxHeight ?? null
    };
}

function createReport(pageId, theme, geometryReport, relationshipReport) {
    const reportId = `${pageId}-${theme}`;
    const counters = Object.fromEntries(
        CATEGORIES.map(category => [category, 0])
    );

    const constraints = Object.fromEntries(
        CATEGORIES.map(category => [category, []])
    );

    const inferredIntentions = [];

    const masterViewport = {
        width: geometryReport.masterViewport?.width ?? null,
        height: geometryReport.masterViewport?.height ?? null,
        actualViewport: geometryReport.actualViewport ?? null
    };

    function addConstraint(category, data) {
        counters[category]++;

        const constraintId =
            `${reportId}-${category}-${String(counters[category]).padStart(3, "0")}`;

        constraints[category].push({
            constraintId,
            category,
            classification: data.classification || "detected",
            evidenceType: data.evidenceType || "detected",
            rule: data.rule,
            elements: data.elements || [],
            observedValues: data.observedValues ?? null,
            inferredIntent: null,
            evidence: data.evidence || {},
            confidence: data.confidence || {
                level: "unknown",
                score: null
            },
            status: data.status || "detected",
            scope: "master-viewport",
            responsiveStatus: "untested",
            adaptationPolicy: "pending"
        });
    }

    function addInferredIntention(data) {
        inferredIntentions.push({
            intentionId:
                `${reportId}-intent-${String(inferredIntentions.length + 1).padStart(3, "0")}`,
            category: data.category,
            possibleIntent: data.possibleIntent,
            elements: data.elements || [],
            evidence: data.evidence || {},
            confidence: data.confidence || {
                level: "unknown",
                score: null
            },
            status: "inferred",
            verificationRequired: true
        });
    }

    const elements = Array.isArray(geometryReport.elements)
        ? geometryReport.elements
        : [];

    const elementMap = new Map(
        elements.map(element => [element.selector, element])
    );

    const relationships = relationshipReport.relationships || {};

    // 1. STRUCTURAL CONSTRAINTS
    for (const relation of relationships.parentChild || []) {
        addConstraint("structural", {
            rule: "parent-child-dom-relationship",
            elements: [relation.parent, relation.child].filter(Boolean),
            observedValues: {
                parent: relation.parent ?? null,
                child: relation.child ?? null
            },
            evidenceType: "dom-detected",
            evidence: {
                source: "Relationship-Analysis",
                details: relation.evidence,
                originalRelationship: relation
            },
            confidence: getConfidence(relation)
        });
    }

    // 2. FUNCTIONAL CONSTRAINTS
    for (const group of relationshipReport.functionalGroups || []) {
        addConstraint("functional", {
            rule: group.type || "functional-group",
            elements: group.members || [group.rootSelector].filter(Boolean),
            observedValues: {
                groupId: group.groupId ?? null,
                groupType: group.type ?? null,
                groupName: group.name ?? null,
                rootSelector: group.rootSelector ?? null,
                parentSelector: group.parentSelector ?? null,
                memberCount: group.memberCount ?? group.members?.length ?? 0
            },
            evidenceType: "functional-group-detected",
            evidence: {
                source: "Relationship-Analysis",
                details: group.evidence,
                originalGroup: group
            },
            confidence: getConfidence(group)
        });

        // Keep possible design intentions separate from detected facts.
        addInferredIntention({
            category: "functional",
            possibleIntent: `The ${group.type || "identified"} group may represent a meaningful website component.`,
            elements: group.members || [group.rootSelector].filter(Boolean),
            evidence: {
                source: "Relationship-Analysis",
                groupId: group.groupId,
                details: group.evidence
            },
            confidence: {
                level: "tentative",
                score: null
            }
        });
    }

    // 3. ALIGNMENT CONSTRAINTS
    const spatialRelationships = geometryReport.spatialRelationships || [];

    for (const relation of spatialRelationships) {
        const relationshipType = relation.relationship || "spatial-relationship";

        if (
            relationshipType === "same-row" ||
            relationshipType === "same-column" ||
            relationshipType === "horizontal-neighbors"
        ) {

const selectors = [
    relation.firstSelector,
    relation.secondSelector
].filter(Boolean);

            addConstraint("alignment", {
                rule: relationshipType,
                elements: selectors,
                observedValues: relation,
                evidenceType: "measured-geometry",
                evidence: {
                    source: "Geometry-Analysis",
                    details: "Spatial relationship detected from measured element rectangles.",
                    originalRelationship: relation
                },
                confidence: getConfidence(relation)
            });
        }
    }

for (const relation of relationships.siblingGeometry || []) {
    const relationshipType = relation.type;

    // Only genuine row and column relationships are alignment constraints.
    if (
        relationshipType !== "same-row" &&
        relationshipType !== "same-column"
    ) {
        continue;
    }

    addConstraint("alignment", {
        rule: relationshipType,
        elements: [
            relation.parent,
            relation.first,
            relation.second
        ].filter(Boolean),
        observedValues: relation,
        evidenceType: "measured-geometry",
        evidence: {
            source: "Relationship-Analysis",
            details: relation.evidence,
            originalRelationship: relation
        },
        confidence: getConfidence(relation)
    });
}

    // 4. SPACING CONSTRAINTS
for (const relation of spatialRelationships) {
    if (
        relation.relationship === "horizontal-neighbors" ||
        relation.relationship === "vertical-neighbors" ||
        relation.relationship === "same-row" ||
        relation.relationship === "same-column"
    ) {
        addConstraint("spacing", {
            rule: `${relation.relationship}-observed-spacing`,
            elements: [
                relation.firstSelector,
                relation.secondSelector
            ].filter(Boolean),
            observedValues: relation,
            evidenceType: "measured-geometry",
            evidence: {
                source: "Geometry-Analysis",
                details: "Observed spatial relationship and measured separation at the master viewport.",
                originalRelationship: relation
            },
            confidence: getConfidence(relation)
        });
    }
}

    // 5. SIZING CONSTRAINTS
    for (const element of elements) {
        if (!element.geometry) continue;

        addConstraint("sizing", {
            rule: "observed-element-dimensions",
            elements: [element.selector],
            observedValues: {
                width: element.geometry.width ?? null,
                height: element.geometry.height ?? null,
                aspectRatio: element.geometry.aspectRatio ?? null,
                minWidth: element.layout?.minWidth ?? null,
                maxWidth: element.layout?.maxWidth ?? null,
                minHeight: element.layout?.minHeight ?? null,
                maxHeight: element.layout?.maxHeight ?? null,
                boxSizing: element.layout?.boxSizing ?? null
            },
            evidenceType: "measured-geometry-and-layout",
            evidence: {
                source: "Geometry-Analysis",
                elementIndex: element.index,
                classification: element.classification
            },
            confidence: {
                level: "high",
                score: 1
            }
        });
    }

    // 6. POSITIONING CONSTRAINTS
    for (const element of elements) {
        if (!element.geometry || !element.layout) continue;

        addConstraint("positioning", {
            rule: "observed-element-positioning",
            elements: [element.selector],
            observedValues: {
                x: element.geometry.x ?? null,
                y: element.geometry.y ?? null,
                documentX: element.geometry.documentX ?? null,
                documentY: element.geometry.documentY ?? null,
                position: element.layout.position ?? null,
                layoutMode: element.layout.layoutMode ?? null,
                zIndex: element.layout.zIndex ?? null,
                transform: element.layout.transform ?? null
            },
            evidenceType: "measured-geometry-and-layout",
            evidence: {
                source: "Geometry-Analysis",
                elementIndex: element.index,
                parentSelector: element.parentSelector
            },
            confidence: {
                level: "high",
                score: 1
            }
        });
    }

    // 7. THEME-SPECIFIC DIFFERENCES
    // Filled later by comparing the corresponding dark/light reports.

    // 8. RESPONSIVE CANDIDATES
    // These are candidates for future testing, not verified responsive rules.
    for (const element of elements) {
        const layout = element.layout || {};
        const classification = element.classification || "";

        const candidateReasons = [];

        if (
            layout.display === "flex" ||
            layout.display === "grid"
        ) {
            candidateReasons.push("Uses a flex or grid layout.");
        }

        if (
            layout.position === "absolute" ||
            layout.position === "fixed"
        ) {
            candidateReasons.push("Uses absolute or fixed positioning.");
        }

        if (
            Number.isFinite(element.geometry?.width) &&
            masterViewport.width &&
            element.geometry.width / masterViewport.width > 0.7
        ) {
            candidateReasons.push("Occupies more than 70% of the reference viewport width.");
        }

        if (candidateReasons.length > 0) {
            addConstraint("responsiveCandidates", {
                rule: "responsive-behaviour-candidate",
                elements: [element.selector],
                classification: "inferred",
                evidenceType: "measured-layout-used-for-inference",
                observedValues: getElementMeasurements(element),
                evidence: {
                    source: "Geometry-Analysis",
                    classification,
                    candidateReasons,
                    note: "Candidate only. Responsive behaviour has not been verified at other viewports."
                },
                confidence: {
                    level: "tentative",
                    score: null
                },
                status: "unverified"
            });
        }
    }

    return {
        schemaVersion: "1.0.0",
        pageId: pageId,
        theme,
        generatedAt: new Date().toISOString(),

        sourceReports: {
            geometry: `Geometry-Analysis/${reportId}/geometry-analysis.json`,
            relationships: `Relationship-Analysis/${reportId}/relationship-analysis.json`
        },

        masterViewport,
        summary: {},

        constraints,

        inferredIntentions,

        validation: {
            errors: [],
            warnings: [
                "Measurements represent the analyzed master viewport only.",
                "Responsive behaviour has not been verified at other viewport sizes.",
                "Detected relationships do not automatically represent mandatory design rules.",
                "Inferred intentions are hypotheses and require validation."
            ]
        }
    };
}

function compareThemes(pageId, darkReport, lightReport) {
    const darkElements = new Map(
        (darkReport.elements || []).map(element => [element.selector, element])
    );

    const lightElements = new Map(
        (lightReport.elements || []).map(element => [element.selector, element])
    );

    const differences = [];

    const properties = [
        "display",
        "position",
        "layoutMode",
        "flexDirection",
        "flexWrap",
        "justifyContent",
        "alignItems",
        "gridTemplateColumns",
        "gridTemplateRows",
        "gap",
        "rowGap",
        "columnGap",
        "width",
        "height",
        "minWidth",
        "maxWidth",
        "minHeight",
        "maxHeight",
        "padding",
        "margin"
    ];

    for (const [selector, darkElement] of darkElements) {
        const lightElement = lightElements.get(selector);

        if (!lightElement) continue;

        const darkValues = getElementMeasurements(darkElement);
        const lightValues = getElementMeasurements(lightElement);

        for (const property of properties) {
            const darkValue = darkValues[property];
            const lightValue = lightValues[property];

            if (JSON.stringify(darkValue) !== JSON.stringify(lightValue)) {
                differences.push({
                    selector,
                    property,
                    darkValue,
                    lightValue
                });
            }
        }
    }

    return differences;
}

function finalizeReport(report, geometryReport) {
    for (const category of CATEGORIES) {
        report.summary[category] = report.constraints[category].length;
    }

    report.summary.totalConstraints = CATEGORIES.reduce(
        (total, category) => total + report.constraints[category].length,
        0
    );

    report.summary.inferredIntentionCount =
        report.inferredIntentions.length;

    report.summary.elementCount =
        geometryReport.summary?.totalElements ??
        geometryReport.elements?.length ??
        0;
}
function runConstraintAnalyzer() {
    ensureDirectory(OUTPUT_DIR);

    const reports = {};
    const summary = {
        generatedAt: new Date().toISOString(),
        analyzer: "constraintAnalyzer",
        pages: {},
        totals: {
            reportsGenerated: 0,
            constraints: 0,
            inferredIntentions: 0
        },
        warnings: [
            "Responsive behaviour remains unverified until additional viewport testing is completed."
        ]
    };

    // Read all source reports first.
    for (const page of PAGES) {
        for (const theme of THEMES) {
            const reportId = `${page}-${theme}`;

            const geometryPath = path.join(
                GEOMETRY_DIR,
                reportId,
                "geometry-analysis.json"
            );

            const relationshipPath = path.join(
                RELATIONSHIP_DIR,
                reportId,
                "relationship-analysis.json"
            );

            reports[reportId] = {
                geometry: readJson(geometryPath),
                relationships: readJson(relationshipPath)
            };
        }
    }

    // Generate individual page/theme reports.
    for (const page of PAGES) {
        summary.pages[page] = {};

        for (const theme of THEMES) {
            const reportId = `${page}-${theme}`;
            const source = reports[reportId];

            const report = createReport(
                page,
                theme,
                source.geometry,
                source.relationships
            );

            finalizeReport(report, source.geometry);

            const outputDirectory = path.join(OUTPUT_DIR, reportId);
            ensureDirectory(outputDirectory);

            const outputPath = path.join(
                outputDirectory,
                "constraint-analysis.json"
            );

            fs.writeFileSync(
                outputPath,
                JSON.stringify(report, null, 2),
                "utf8"
            );

            summary.pages[page][theme] = {
                output: `Constraint-Analysis/${reportId}/constraint-analysis.json`,
                ...report.summary
            };

            summary.totals.reportsGenerated++;
            summary.totals.constraints += report.summary.totalConstraints;
            summary.totals.inferredIntentions += report.summary.inferredIntentionCount;

           
        }

        // Compare dark and light layouts for the same page.
        const differences = compareThemes(
            page,
            reports[`${page}-dark`].geometry,
            reports[`${page}-light`].geometry
        );

        for (const theme of THEMES) {
            const reportId = `${page}-${theme}`;
            const outputPath = path.join(
                OUTPUT_DIR,
                reportId,
                "constraint-analysis.json"
            );

            const report = readJson(outputPath);

            report.constraints.themeSpecific = differences.map(
                (difference, index) => ({
                    constraintId:
                        `${reportId}-themeSpecific-${String(index + 1).padStart(3, "0")}`,
                    category: "themeSpecific",
                    classification: "detected",
                    evidenceType: "dark-light-report-comparison",
                    rule: "theme-layout-difference",
                    elements: [difference.selector],
                    observedValues: {
                        property: difference.property,
                        currentThemeValue: theme === "dark"
                            ? difference.darkValue
                            : difference.lightValue,
                        comparisonThemeValue: theme === "dark"
                            ? difference.lightValue
                            : difference.darkValue
                    },
                    inferredIntent: null,
                    evidence: {
                        sourceReports: [
                            `Geometry-Analysis/${page}-dark/geometry-analysis.json`,
                            `Geometry-Analysis/${page}-light/geometry-analysis.json`
                        ],
                        comparison: difference
                    },
                    confidence: {
                        level: "high",
                        score: 1
                    },
                    status: "detected",
                    scope: "master-viewport",
                    responsiveStatus: "untested",
                    adaptationPolicy: "pending"
                })
            );

            report.summary.themeSpecific =
                report.constraints.themeSpecific.length;

            report.summary.totalConstraints = CATEGORIES.reduce(
                (total, category) =>
                    total + report.constraints[category].length,
                0
            );

            fs.writeFileSync(
                outputPath,
                JSON.stringify(report, null, 2),
                "utf8"
            );

            summary.pages[page][theme].themeSpecific =
                report.summary.themeSpecific;

            summary.pages[page][theme].totalConstraints =
                report.summary.totalConstraints;
console.log(
    `${reportId}: ${report.summary.totalConstraints} constraints | ` +
    `${report.summary.inferredIntentionCount} inferred intentions`
);
        }
    }

    summary.totals.constraints = Object.values(summary.pages)
        .flatMap(page => Object.values(page))
        .reduce((total, item) => total + item.totalConstraints, 0);

    const summaryPath = path.join(
        OUTPUT_DIR,
        "constraint-analysis-summary.json"
    );

    fs.writeFileSync(
        summaryPath,
        JSON.stringify(summary, null, 2),
        "utf8"
    );

    console.log("\nConstraint Analysis completed.");
    console.log(`Reports generated: ${summary.totals.reportsGenerated}`);
    console.log(`Total constraints: ${summary.totals.constraints}`);
    console.log(`Inferred intentions: ${summary.totals.inferredIntentions}`);
    console.log(`Summary: ${summaryPath}`);
}

try {
    runConstraintAnalyzer();
} catch (error) {
    console.error("\nConstraint Analysis failed:");
    console.error(error.message);
    process.exitCode = 1;
}
