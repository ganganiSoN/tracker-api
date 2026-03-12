const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const analyzeRisk = async (req, res, next) => {
  try {
    const { title, details } = req.body;

    // 1. Strict JSON Prompt Engineering
    const prompt = `
      Analyze the following content for toxicity, risk, or severe rule violations.
      Title: ${title}
      Details: ${details}

      Return ONLY a valid JSON object with no markdown formatting, no backticks, and no extra text.
      Use this exact structure:
      {
        "riskScore": (a number between 0.0 and 1.0, where 1.0 is highly toxic/risky),
        "riskLevel": (exactly one of: "Safe", "Warning", "Critical")
      }
    `;

    // 2. Call the AI
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(prompt);

    console.log("::: result", result);

    // 3. Clean and Parse the JSON
    let responseText = result.response.text().trim();

    // Safety net: Strip out markdown blockticks if the AI accidentally includes them
    responseText = responseText
      .replace(/```json/g, "")
      .replace(/```/g, "")
      .trim();

    const riskData = JSON.parse(responseText);

    // 4. Attach the AI's grading to the request object
    req.riskData = riskData;

    // 5. Move to the next function (the actual route)
    next();
  } catch (error) {
    console.error("Risk Analysis Middleware Failed:", error);
    // Fallback: If the AI fails or JSON parsing breaks, default to Safe so the app doesn't crash
    req.riskData = { riskScore: 0, riskLevel: "Safe" };
    next();
  }
};

module.exports = analyzeRisk;
