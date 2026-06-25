import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const { itemName, quantity } = await req.json();
    const cleanApiKey = (process.env.GEMINI_API_KEY || '').replace(/['"]/g, '').trim();

    // Step 1: Dynamically discover allowed models
    const listResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${cleanApiKey}`);
    const listData = await listResponse.json();

    if (!listResponse.ok) throw new Error("Failed to fetch models");

    const availableModels = listData.models || [];
    let targetModel = availableModels.find((m: any) => m.name.includes('gemini-1.5-flash'))?.name;
    if (!targetModel) targetModel = availableModels.find((m: any) => m.name.includes('gemini-pro'))?.name;
    if (!targetModel) targetModel = availableModels.find((m: any) => m.supportedGenerationMethods?.includes('generateContent'))?.name;

    if (!targetModel) throw new Error("No compatible models found.");

    const prompt = `
      A donor just donated:
      Food: ${itemName}
      Quantity: ${quantity}

      Task 1: Calculate realistically how many individual meals this will serve (e.g., 20kg rice = ~60 meals). Return ONLY a number.
      Task 2: Write a beautiful, short, heartfelt thank you note (max 2 sentences) mentioning the specific food.
      Task 3: Assign a 1-2 word "Badge" for their profile (e.g., "Rice Savior", "Bulk Hero", "Fresh Angel").

      Respond strictly in this JSON format:
      {
        "mealsServed": 10,
        "thankYouNote": "Your note here.",
        "badgeName": "Badge Title"
      }
    `;

    // Step 2: Call the dynamic model
    const generateResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/${targetModel}:generateContent?key=${cleanApiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });

    const generateData = await generateResponse.json();

    if (!generateResponse.ok) throw new Error("Failed generation");

    let responseText = generateData.candidates[0].content.parts[0].text;
    const start = responseText.indexOf('{');
    const end = responseText.lastIndexOf('}');
    if (start !== -1 && end !== -1) {
        responseText = responseText.substring(start, end + 1);
    }
    
    return NextResponse.json(JSON.parse(responseText));
    
  } catch (error) {
    console.error('Impact Calc Error:', error);
    return NextResponse.json({ 
      mealsServed: 45, 
      thankYouNote: "Thank you for your generous donation! Your contribution is bridging the gap between waste and hunger today.", 
      badgeName: "Community Hero" 
    });
  }
}