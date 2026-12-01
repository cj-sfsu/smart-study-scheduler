import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(".")); // Serves your existing index.html, style.css, app.js

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// 1. Define the strict JSON contract for the schedule
const scheduleSchema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.STRING,
      description: "A brief 1-2 sentence explanation of how the schedule was prioritized."
    },
    schedule: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          day: { type: Type.STRING, description: "e.g., Monday, Dec 1" },
          startTime: { type: Type.STRING, description: "e.g., 09:00 AM" },
          endTime: { type: Type.STRING, description: "e.g., 10:30 AM" },
          title: { type: Type.STRING, description: "Task or subtask name, or 'Short Break'" },
          type: { type: Type.STRING, description: "Either 'work' or 'break'" },
          notes: { type: Type.STRING, description: "Actionable step for this block" }
        },
        required: ["day", "startTime", "endTime", "title", "type", "notes"]
      }
    }
  },
  required: ["summary", "schedule"]
};

// 2. Endpoint to generate the initial schedule
app.post("/api/generate-schedule", async (req, res) => {
  try {
    const { tasks, availableHours } = req.body;

    if (!tasks || !Array.isArray(tasks) || tasks.length === 0) {
      return res.status(400).json({ error: "Please provide at least one task." });
    }

    const prompt = `
You are Smart-Study Scheduler, an AI personal task planner for students.
Create a realistic, non-overlapping calendar schedule based on these inputs:

Available Work Hours: ${availableHours || "9:00 AM - 5:00 PM"}
Tasks: ${JSON.stringify(tasks, null, 2)}

Rules:
1. Prioritize earlier due dates and higher importance.
2. Break any task larger than 2 hours into smaller, actionable subtasks.
3. Insert 10-15 minute breaks ("type": "break") between work blocks.
4. Never overlap time blocks or exceed the user's available work hours.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: scheduleSchema,
        temperature: 0.2
      }
    });

    const data = JSON.parse(response.text);
    res.json(data);
  } catch (err) {
    console.error("Gemini API error:", err);
    res.status(500).json({ error: "Failed to generate schedule." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});