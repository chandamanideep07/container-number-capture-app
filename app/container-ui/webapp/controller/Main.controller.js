sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast"
], function (Controller, MessageToast) {
    "use strict";

    return Controller.extend("container.ui.controller.Main", {

        onSaveManual: async function () {
            const value = this.byId("manualInput").getValue();

            if (!value) {
                MessageToast.show("Enter container number");
                return;
            }

            await fetch("/odata/v4/container/ContainerEntries", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    containerNumber: value,
                    entryType: "Manual"
                })
            });

            MessageToast.show("Manual saved");
        },

        onOpenCamera: async function () {
            try {
                const video = document.getElementById("cameraVideo");

                const stream = await navigator.mediaDevices.getUserMedia({
                    video: {
                        width: { ideal: 1280 },
                        height: { ideal: 720 }
                    }
                });

                video.srcObject = stream;
                MessageToast.show("Camera opened");

            } catch (error) {
                console.error(error);
                MessageToast.show("Camera not working");
            }
        },

        onCaptureImage: async function () {
            const video = document.getElementById("cameraVideo");
            const canvas = document.getElementById("captureCanvas");

            if (!video || !canvas) {
                MessageToast.show("Camera not ready");
                return;
            }

            if (!video.videoWidth || !video.videoHeight) {
                MessageToast.show("Camera still loading");
                return;
            }

            canvas.width = 640;
            canvas.height = 360;

            const ctx = canvas.getContext("2d");

            // Step 1: Capture image
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            const imageData = canvas.toDataURL("image/jpeg", 0.45);

            MessageToast.show("Image captured. Detecting text...");

            try {
                const response = await fetch("/odata/v4/container/extractContainerNumber", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ imageData: imageData })
                });

                const data = await response.json();
                const result = JSON.parse(data.value);

                console.log("OCR Result:", result);

                // Step 2: Draw captured image again
                const img = new Image();

                img.onload = () => {
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                    const scaleX = canvas.width / result.imageWidth;
                    const scaleY = canvas.height / result.imageHeight;

                    // Step 3: Draw bounding boxes around detected text
                    result.words.forEach(word => {
                        if (!word.text) return;

                        ctx.strokeStyle = "red";
                        ctx.lineWidth = 2;

                        ctx.strokeRect(
                            word.x * scaleX,
                            word.y * scaleY,
                            word.width * scaleX,
                            word.height * scaleY
                        );

                        ctx.fillStyle = "red";
                        ctx.font = "14px Arial";
                        ctx.fillText(
                            word.text,
                            word.x * scaleX,
                            (word.y * scaleY) - 4
                        );
                    });
                };

                img.src = imageData;

                // Step 4: Display extracted text
                this.byId("ocrTextArea").setValue(result.extractedText);
                this.byId("capturedInput").setValue(result.extractedText);

                MessageToast.show("Text boxes drawn and text extracted");

            } catch (error) {
                console.error("Frontend OCR error:", error);
                this.byId("capturedInput").setValue("OCR failed");
                this.byId("ocrTextArea").setValue("OCR failed");
                MessageToast.show("OCR failed");
            }
        },

        onSaveCaptured: async function () {
            const value = this.byId("capturedInput").getValue();

            if (!value) {
                MessageToast.show("Capture first");
                return;
            }

            await fetch("/odata/v4/container/ContainerEntries", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    containerNumber: value,
                    entryType: "Camera OCR Text"
                })
            });

            MessageToast.show("Captured saved");
        }

    });
});