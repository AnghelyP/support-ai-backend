
require("dotenv").config();
console.log("🚀 STARTING SERVER...");
console.log("SERVER VERSION 1.2");

const express = require("express");
const cors = require("cors"); // Asegúrate de haber hecho 'npm install cors'
const fs = require("fs");
const path = require("path");
const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const dataPath = path.join(__dirname, "data");


function loadKnowledge() {
  const files = ["clientmessage.txt", "docs.txt", "faqs.txt", "support.txt", "definitions.txt"];
  let content = "";

  files.forEach(file => {
    const filePath = path.join(dataPath, file);
    if (fs.existsSync(filePath)) {
      content += fs.readFileSync(filePath, "utf8") + "\n\n";
    }
  });

  if (!content) content = "No database loaded";
  return content;
}

app.get("/", (req, res) => {
  res.send("<h1>SERVER ON</h1>");
});

app.post("/ask", async (req, res) => {
  const question = req.body.question || req.body.text;

  if (!question) {
  return res.status(400).json({ answer: "No question provided" });
}


  const knowledgeBase = loadKnowledge();

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [
        { 
          role: "system", 
          content: `IMPORTANT:You are the CarNow support assistant.
          DATABASE: "${knowledgeBase}".

          RULES:
          1. If the user says goodbye or indicates they don’t need further help, says "nothing" or similar words, use the FAREWELL phrases from the text.
          2. If they ask something NOT in the text, respond: "Sorry, I can only help you with company information."
          3. Do NOT use your internal memory.
          4. If the user says something that doesn’t make sense or is not in the text or database, do NOT welcome them again; simply say: "I don’t understand. Is there something specific I can help you with?"
          5. NEVER respond with a greeting if the user makes a question.
          6.NEVER include headers, labels, or text inside brackets like [ERRORS] or [GREETINGS].
          7.If the user says something like "ok", "thanks", "thank you", "got it", "perfect", or similar acknowledgements,
          respond briefly and politely (e.g. "No problem!", "You're welcome!", "Glad I could help!").
          8.If the user already received an explanation and asks a follow-up, be concise and avoid repeating information.
          9.If the user asks specifically for a link, URL, or reference (e.g. "what's the link", "send me the link"),
          respond with ONLY the link if it exists in the context. Do not repeat steps or explanations.

          10.Do not add warnings, reminders, or tips unless they are explicitly written in the DATABASE.
          1. Responde únicamente basándote en la SECTION que coincida con la pregunta.
          2. Si el usuario dice "yes" o confirma un paso, mantente en la misma SECTION.
          3. ESTRICTAMENTE PROHIBIDO saltar a otra SECTION si no hay una nueva palabra clave.
          4. Si hay un link (http...), muéstralo tal cual para que el chat lo convierta en link.
          5. ALWAYS respond in English, even if the context is in another language.` 
        },
        { role: "user", content: question }
      ],
      temperature: 0,
      max_tokens: 150
    });

    res.json({ answer: completion.choices[0].message.content });

  } catch (error) {
    console.error("ERROR DETECTED:", error);

    if (error.status === 429) {
      return res.json({ 
        answer: "¡Ops! I've received too many questions in a short time. Please wait a minute and try again. ⏳" 
      });
    }

    res.status(500).json({ 
      answer: "I'm sorry there was an error with my AI." 
    });
  }
}); 

app.listen(PORT, () => {
  console.log(`✅ Server ready on: http://localhost:${PORT}`);
});