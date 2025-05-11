"use strict";

import powerbi from "powerbi-visuals-api";
import { FormattingSettingsService } from "powerbi-visuals-utils-formattingmodel";
import "./../style/visual.less";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import IVisualHost = powerbi.extensibility.visual.IVisualHost;

export class Visual implements IVisual {
    private target: HTMLElement;
    private chatContainer: HTMLElement;
    private messagesContainer: HTMLElement;
    private inputField: HTMLInputElement;
    private sendButton: HTMLButtonElement;
    private host: IVisualHost;
    private formattingSettings: FormattingSettingsService;
    private chatHistory: Array<{role: string, content: string}> = [];
    private apiUrl: string = "";
    private headerText: string = " Anheuser-Busch InBev CP&A Bible Bot";
    private buttonColor: string = "#ffcc00";

    constructor(options: VisualConstructorOptions) {
        this.target = options.element;
        this.host = options.host;
        this.formattingSettings = new FormattingSettingsService();

        // Create main container
        this.chatContainer = document.createElement("div");
        this.chatContainer.className = "chatbot-visual";
        this.target.appendChild(this.chatContainer);

        // Create header
        const header = document.createElement("div");
        header.className = "chat-header";
        header.textContent = this.headerText;
        this.chatContainer.appendChild(header);

        // Create messages container
        this.messagesContainer = document.createElement("div");
        this.messagesContainer.className = "chat-messages";
        this.chatContainer.appendChild(this.messagesContainer);

        // Create input container
        const inputContainer = document.createElement("div");
        inputContainer.className = "chat-input";
        this.chatContainer.appendChild(inputContainer);

        // Create input field
        this.inputField = document.createElement("input");
        this.inputField.type = "text";
        this.inputField.placeholder = "Type your question here...";
        this.inputField.addEventListener("keypress", (e) => {
            if (e.key === "Enter") {
                this.sendMessage();
            }
        });
        inputContainer.appendChild(this.inputField);

        // Create send button
        this.sendButton = document.createElement("button");
        this.sendButton.textContent = "Send";
        this.sendButton.style.backgroundColor = this.buttonColor;
        this.sendButton.addEventListener("click", () => {
            this.sendMessage();
        });
        inputContainer.appendChild(this.sendButton);
    }

    public update(options: VisualUpdateOptions) {
        // Update formatting settings
        const objects = options.dataViews[0]?.metadata?.objects;
        if (objects) {
            const chatSettings = objects["chatSettings"];
            if (chatSettings) {
                this.apiUrl = chatSettings["apiUrl"] as string || this.apiUrl;
                this.headerText = chatSettings["headerText"] as string || this.headerText;
                
                const buttonColorObj = chatSettings["buttonColor"];
                if (buttonColorObj && buttonColorObj["solid"] && buttonColorObj["solid"]["color"]) {
                    this.buttonColor = buttonColorObj["solid"]["color"] as string;
                    this.sendButton.style.backgroundColor = this.buttonColor;
                }
                
                // Update header text
                const header = this.chatContainer.querySelector(".chat-header") as HTMLElement;
                if (header) {
                    header.textContent = this.headerText;
                }
            }
        }
        
        this.refreshVisual();
    }

    private refreshVisual() {
        // Adjust height to ensure everything fits
        const header = this.chatContainer.querySelector(".chat-header") as HTMLElement;
        const inputContainer = this.chatContainer.querySelector(".chat-input") as HTMLElement;
        
        if (header && inputContainer && this.messagesContainer) {
            const totalHeight = this.chatContainer.clientHeight;
            const headerHeight = header.clientHeight;
            const inputHeight = inputContainer.clientHeight;
            
            this.messagesContainer.style.height = `${totalHeight - headerHeight - inputHeight}px`;
            this.scrollToBottom();
        }
    }

    private sendMessage() {
        const userInput = this.inputField.value.trim();
        if (!userInput) return;

        // Add user message to chat
        this.addMessageToChat("user", userInput);
        
        // Clear input field
        this.inputField.value = "";
        
        // Add user message to history
        this.chatHistory.push({ role: "user", content: userInput });
        
        // Show loading indicator
        this.addMessageToChat("bot", "Thinking...", "loading-message");
        
        // Call Python backend API
        this.callPythonBackend(userInput)
            .then(response => {
                // Remove loading indicator
                const loadingMsg = this.messagesContainer.querySelector(".loading-message");
                if (loadingMsg) {
                    this.messagesContainer.removeChild(loadingMsg);
                }
                
                // Add bot response to chat
                this.addMessageToChat("bot", response);
                
                // Add bot response to history
                this.chatHistory.push({ role: "bot", content: response });
            })
            .catch(error => {
                // Remove loading indicator
                const loadingMsg = this.messagesContainer.querySelector(".loading-message");
                if (loadingMsg) {
                    this.messagesContainer.removeChild(loadingMsg);
                }
                
                // Add error message
                this.addMessageToChat("bot", "Sorry, there was an error processing your request. Please try again.");
                console.error("API call error:", error);
            });
    }

    private addMessageToChat(role: string, content: string, className?: string) {
        const messageElement = document.createElement("div");
        messageElement.className = `message ${role}`;
        if (className) {
            messageElement.classList.add(className);
        }
        messageElement.textContent = content;
        this.messagesContainer.appendChild(messageElement);
        this.scrollToBottom();
    }

    private scrollToBottom() {
        this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
    }

    private async callPythonBackend(query: string): Promise<string> {
        if (!this.apiUrl) {
            return "Please configure the API URL in the visual settings.";
        }

        try {
            const response = await fetch(this.apiUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    query: query,
                    history: this.chatHistory
                })
            });

            if (!response.ok) {
                throw new Error(`API returned ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();
            return data.response || "No response received";
        } catch (error) {
            console.error("Error calling Python backend:", error);
            throw error;
        }
    }

    /**
     * Returns properties pane formatting model content hierarchies, properties and latest formatting values.
     */
    // public getFormattingModel(): powerbi.visuals.FormattingModel {
    //     return this.formattingSettings.buildFormattingModel({
    //         // Create formatting property groups
    //         chatSettings: {
    //             displayName: "Chat Settings",
    //             properties: {
    //                 apiUrl: {
    //                     displayName: "API URL",
    //                     description: "Enter the URL of your Python backend API",
    //                     type: {
    //                         text: true
    //                     },
    //                     value: this.apiUrl
    //                 },
    //                 headerText: {
    //                     displayName: "Header Text",
    //                     description: "Text to display in the chat header",
    //                     type: {
    //                         text: true
    //                     },
    //                     value: this.headerText
    //                 },
    //                 buttonColor: {
    //                     displayName: "Button Color",
    //                     description: "Color of the send button",
    //                     type: {
    //                         fill: {
    //                             solid: {
    //                                 color: true
    //                             }
    //                         }
    //                     },
    //                     value: {
    //                         solid: {
    //                             color: this.buttonColor
    //                         }
    //                     }
    //                 }
    //             }
    //         }
    //     });
    // }
    public getFormattingModel(): powerbi.visuals.FormattingModel {
        return this.formattingSettings.buildFormattingModel({
            // Use type assertion to avoid TypeScript errors with custom properties
            chatSettings: {
                displayName: "Chat Settings",
                properties: {
                    apiUrl: {
                        displayName: "API URL",
                        description: "Enter the URL of your Python backend API",
                        type: {
                            text: true
                        },
                        value: this.apiUrl
                    },
                    headerText: {
                        displayName: "Header Text", 
                        description: "Text to display in the chat header",
                        type: {
                            text: true
                        },
                        value: this.headerText
                    },
                    buttonColor: {
                        displayName: "Button Color",
                        description: "Color of the send button",
                        type: {
                            fill: {
                                solid: {
                                    color: true
                                }
                            }
                        },
                        value: {
                            solid: {
                                color: this.buttonColor
                            }
                        }
                    }
                }
            }
        } as any); // Add "as any" here to avoid TypeScript errors
    }
}