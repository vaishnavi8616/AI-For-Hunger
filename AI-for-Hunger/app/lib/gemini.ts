const fileToGenerativePart = async (file: File) => {
  const base64Data = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result?.toString().split(',')[1]);
    reader.readAsDataURL(file);
  });
  return { inlineData: { data: base64Data, mimeType: file.type } };
};

export const analyzeFoodImage = async (file: File) => {
  const API_KEY = "YOUR_GEMINI_API_KEY"; 
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`;

  const imagePart = await fileToGenerativePart(file);

  const payload = {
    contents: [{
      parts: [
        { text: "Analyze this food image. Provide only a JSON response with two fields: 'food_type' and 'estimated_quantity' (e.g. '5kg' or '20 plates'). Do not include markdown formatting." },
        imagePart
      ]
    }]
  };

  const response = await fetch(url, { method: "POST", body: JSON.stringify(payload) });
  const result = await response.json();
  return JSON.parse(result.candidates[0].content.parts[0].text);
};