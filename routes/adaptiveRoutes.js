
const express = require("express");
const fs = require("fs/promises");
const path = require("path");

const router = express.Router();

// Private master reference configuration directory
const referenceDirectory = path.join(
    __dirname,
    "..",
    "Adaptive-System",
    "Page-References"
);

// Only registered EXCEL YOU pages are allowed
const allowedPages = {
    login: "login-reference.json",
    signup: "signup-reference.json"
};

// GET /api/adaptive/reference/:pageId
router.get("/reference/:pageId", async (req, res) => {

    const pageId = req.params.pageId;
    const configFile = allowedPages[pageId];

    // Reject unknown page identifiers
    if (!configFile) {
        return res.status(404).json({
            success: false,
            message: "Adaptive page reference not found."
        });
    }

    try {

        const configPath = path.join(
            referenceDirectory,
            configFile
        );

        const fileContent = await fs.readFile(
            configPath,
            "utf8"
        );

// Remove UTF-8 BOM if present before parsing JSON
    const cleanFileContent = fileContent.replace(/^\uFEFF/, "");

    const config = JSON.parse(cleanFileContent);
        // Verify the configuration belongs to the requested page
        if (config.pageId !== pageId) {
            throw new Error("Page reference ID mismatch.");
        }

        // Return only information required by browser runtime.
        // Screenshot paths and original source paths remain private.
        return res.json({
            success: true,
            pageId: config.pageId,
            pageRoute: config.pageRoute,
            masterViewport: config.masterViewport
        });

    } catch (error) {

        console.error(
            "Adaptive reference loading error:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Unable to load adaptive reference configuration."
        });
    }
});

module.exports = router;
