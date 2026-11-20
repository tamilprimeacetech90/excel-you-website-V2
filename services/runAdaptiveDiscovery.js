
const fs = require("fs/promises");
const path = require("path");

const { discoverPage } = require("./adaptiveDiscoveryService");

const projectRoot = path.resolve(__dirname, "..");

const outputDirectory = path.join(
    projectRoot,
    "Adaptive-System",
    "Discovery-Reports"
);

async function main() {

    await fs.mkdir(outputDirectory, {
        recursive: true
    });

    const pages = ["login", "signup"];

    for (const pageId of pages) {

        console.log(`\nAnalysing ${pageId.toUpperCase()}...`);

        const report = await discoverPage(pageId);

        const output = {
            generatedAt: new Date().toISOString(),
            generator: "EXCEL YOU HTML-CSS Discovery Engine",
            generatorVersion: "1.0",
            ...report
        };

        const outputFile = path.join(
            outputDirectory,
            `${pageId}-discovery-report.json`
        );

        await fs.writeFile(
            outputFile,
            JSON.stringify(output, null, 2) + "\n",
            "utf8"
        );

        console.log("SUCCESS:", outputFile);
        console.log(
            "Local stylesheets:",
            report.summary.localStylesheetCount
        );
        console.log(
            "CSS rules:",
            report.summary.totalCssRules
        );
        console.log(
            "Warnings:",
            report.warnings.length
        );
    }

    console.log("\nAll discovery reports generated successfully.");
}

main().catch(error => {
    console.error("REPORT GENERATION FAILED:", error);
    process.exitCode = 1;
});
