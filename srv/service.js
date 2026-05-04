require("dotenv").config();

const cds = require("@sap/cds");
const { AzureKeyCredential, DocumentAnalysisClient } = require("@azure/ai-form-recognizer");

const endpoint = process.env.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT;
const key = process.env.AZURE_DOCUMENT_INTELLIGENCE_KEY;

function extractContainerNumber(text) {
    if (!text) return "";

    const cleaned = text
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "");

    const match = cleaned.match(/[A-Z]{4}[0-9]{7}/);

    return match ? match[0] : "";
}

module.exports = cds.service.impl(async function () {

    this.on("extractContainerNumber", async (req) => {
        try {
            const { imageData } = req.data;

            if (!imageData) {
                return JSON.stringify({
                    extractedText: "Image data missing",
                    rawText: "",
                    words: [],
                    imageWidth: 1,
                    imageHeight: 1
                });
            }

            if (!endpoint || !key) {
                return JSON.stringify({
                    extractedText: "Azure key or endpoint missing",
                    rawText: "",
                    words: [],
                    imageWidth: 1,
                    imageHeight: 1
                });
            }

            const base64 = imageData.replace(/^data:image\/\w+;base64,/, "");
            const imageBuffer = Buffer.from(base64, "base64");

            const client = new DocumentAnalysisClient(
                endpoint,
                new AzureKeyCredential(key)
            );

            const poller = await client.beginAnalyzeDocument(
                "prebuilt-read",
                imageBuffer
            );

            const result = await poller.pollUntilDone();

            let rawText = "";
            const words = [];

            for (const page of result.pages || []) {
                for (const line of page.lines || []) {
                    rawText += line.content + "\n";

                    if (line.polygon && line.polygon.length >= 4) {
                        const xs = line.polygon.map(p => p.x);
                        const ys = line.polygon.map(p => p.y);

                        words.push({
                            text: line.content,
                            confidence: 90,
                            x: Math.min(...xs),
                            y: Math.min(...ys),
                            width: Math.max(...xs) - Math.min(...xs),
                            height: Math.max(...ys) - Math.min(...ys)
                        });
                    }
                }
            }

            const containerNumber =
                extractContainerNumber(rawText) || "No valid container number";

            return JSON.stringify({
                extractedText: containerNumber,
                rawText,
                words,
                imageWidth: 1,
                imageHeight: 1
            });

        } catch (error) {
            console.error("Azure OCR ERROR:", error);

            return JSON.stringify({
                extractedText: "Azure OCR failed",
                rawText: "",
                words: [],
                imageWidth: 1,
                imageHeight: 1
            });
        }
    });

});