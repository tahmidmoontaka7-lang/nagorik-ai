#### 🇧🇩 Nagorik AI (নাগরিক AI)

**Nagorik AI** is an AI-powered citizen service assistant designed to help Bangladeshi citizens easily understand government procedures, required documents, official fees, and application formats in simple **Bengali** and **Banglish**. 

🔗 **Live Demo:** : https://nagorik-ai-bice.vercel.app/ 

#### ✨ Key Features

* **Bilingual Support (Bangla & Banglish):** Understands natural queries in both Bengali script and Banglish, responding in clear, polite Bengali.
* **Real-Time Official Verification:** Integrated with **Google Search Grounding** to verify the latest rules, fees, and updates directly from official .gov.bd portals.
* **Step-by-Step Guidance:** Covers essential public services including **e-Passport**, **NID Correction**, **Online Police GD**, and **Birth Registration**.
* **Instant Document Drafting:** Generates ready-to-use templates for General Diaries (GD) and official applications upon request.
* **Resilient Architecture:** Built with automatic fallback handling and conversation memory for seamless follow-up questions.

#### 🛠️ Tech Stack

* **Framework:** Next.js 16 (App Router)
* **Styling:** Tailwind CSS & Lucide Icons
* **AI Engine:** Google Gemini API (@google/genai SDK - gemini-3.5-flash-lite) with Google Search Grounding
* **Markdown Rendering:** react-markdown & remark-gfm
* **Deployment:** Vercel

#### 🚀 Getting Started (Local Setup)

1. **Clone the repository:** 

bash

git clone https://github.com/your-username/nagorik-ai.git
cd nagorik-ai

Use code with caution.

Copy code text to clipboard.
2. **Install dependencies:** 

bash

npm install

Use code with caution.

Copy code text to clipboard.
3. **Set up environment variables:**
Create a .env.local file in the root directory and add your Google AI Studio API key: 

env

GEMINI_API_KEY=your_gemini_api_key_here

Use code with caution.

Copy code text to clipboard.
4. **Run the development server:** 

bash

npm run dev

Use code with caution.

Copy code text to clipboard.

Open [http://localhost:3000](http://localhost:3000) in your browser.

#### ⚠️ Disclaimer

Nagorik AI provides informational guidance based on publicly available government resources. Users are advised to verify critical fees and deadlines on official Bangladesh government portals (gov.bd) before submitting applications.
