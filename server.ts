import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import cors from "cors";
import { config } from "dotenv";

// Load environment variables from .env file
config();

// Catalog of high-quality clothing images for the "Google Lens" style matching
const CLOTHING_CATALOG = [
  { keywords: ["t-shirt", "white", "blanc", "tshirt"], url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&q=80" },
  { keywords: ["t-shirt", "black", "noir", "tshirt"], url: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=400&q=80" },
  { keywords: ["shirt", "chemise", "button"], url: "https://images.unsplash.com/photo-1596755094514-f87e32f6b717?w=400&q=80" },
  { keywords: ["jacket", "veste", "leather", "cuir"], url: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=400&q=80" },
  { keywords: ["sweater", "pull", "hoodie", "sweatshirt"], url: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=400&q=80" },
  { keywords: ["jeans", "blue", "denim", "bleu"], url: "https://images.unsplash.com/photo-1542272604-787c3835535d?w=400&q=80" },
  { keywords: ["pants", "trousers", "pantalon", "black", "noir"], url: "https://images.unsplash.com/photo-1624378439575-d1ead6bb2463?w=400&q=80" },
  { keywords: ["dress", "robe", "summer"], url: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=400&q=80" },
  { keywords: ["shoes", "sneakers", "chaussures", "baskets"], url: "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=400&q=80" },
  { keywords: ["boots", "bottes"], url: "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?w=400&q=80" },
  { keywords: ["coat", "manteau"], url: "https://images.unsplash.com/photo-1539533113208-f6df8cc8b543?w=400&q=80" }
];

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));

  app.post("/api/scan", async (req, res) => {
    try {
      const { imageBase64 } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: "Missing imageBase64" });
      }

      // Initialize Gemini
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is missing");
      }
      
      const ai = new GoogleGenAI({ apiKey });
      
      // Extract the raw base64 data (remove data:image/jpeg;base64, prefix)
      const base64Data = imageBase64.replace(/^data:image\/[a-z]+;base64,/, "");
      
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          `Analyze this image and return a JSON object containing details about the MAIN clothing item in the image. Act like Google Lens: identify the exact product and brand if possible. Use French.
If there is no clothing, return {"isClothing": false}.
Otherwise, return:
{
  "isClothing": true,
  "description": "Short name (e.g. Veste en cuir noir)",
  "brand": "Nom de la marque (or 'Inconnue' if not recognizable)",
  "productImageUrl": "URL d'une image professionnelle de ce produit exact trouvée sur le web (très important, récupérer une image https://... existante de ce produit ou similaire trouvé par recherche)",
  "category": "hauts" | "bas" | "chaussures" | "accessoires",
  "color": "Noir" | "Blanc" | "Bleu" | "Rouge" | "Vert" | "Beige" | "Autre",
  "material": "Coton" | "Jean" | "Cuir" | "Laine" | "Soie" | "Synthétique" | "Autre"
}`,
          {
            inlineData: {
              data: base64Data,
              mimeType: "image/jpeg"
            }
          }
        ],
        config: {
          responseMimeType: "application/json",
          tools: [{ googleSearch: {} }]
        }
      });

      let text = response.text ? response.text.trim() : "{}";
      console.log("Gemini JSON analysis result:", text);
      let aiData: any = {};
      try {
        aiData = JSON.parse(text);
      } catch (e) {
        console.error("Failed to parse Gemini JSON:", text);
      }

      if (!aiData.isClothing) {
        return res.json({ 
          success: true, 
          enhancedImage: null, 
          description: "Habit non reconnu" 
        });
      }

      // Try to find a match in our high-quality catalog based on description
      const words = aiData.description ? aiData.description.toLowerCase().split(/[\s,]+/) : [];
      let bestMatch = null;
      let maxScore = 0;

      for (const item of CLOTHING_CATALOG) {
        let score = 0;
        for (const w of words) {
          if (item.keywords.includes(w) || w.includes(item.keywords[0])) {
            score++;
          }
        }
        if (score > maxScore) {
          maxScore = score;
          bestMatch = item;
        }
      }

      return res.json({ 
        success: true, 
        enhancedImage: aiData.productImageUrl || (bestMatch && maxScore > 0 ? bestMatch.url : null), 
        description: aiData.description || "Nouvel habit",
        category: aiData.category || "tous",
        brand: aiData.brand && aiData.brand !== 'Inconnue' ? aiData.brand : "",
        color: aiData.color || "",
        material: aiData.material || ""
      });
    } catch (error: any) {
      console.error("Scan error:", error);
      res.status(500).json({ error: error.message || "Failed to scan image" });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
