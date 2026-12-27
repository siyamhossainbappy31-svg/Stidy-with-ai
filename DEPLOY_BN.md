# Study with AI — Vercel (Free Hobby Plan) ডেপ্লয়মেন্ট গাইড

এই প্রজেক্টটি **GitHub থেকে Vercel (ফ্রি Hobby প্ল্যান)**-এ সরাসরি ডেপ্লয় করার জন্য প্রস্তুত করা হয়েছে। `GEMINI_API_KEY` শুধু সার্ভার সাইডে (`/api/ask.ts`) ব্যবহৃত হয়—ব্রাউজারে কখনোই যায় না।

## প্রয়োজনীয় ফাইলসমূহ
- `api/ask.ts` — Vercel Serverless Function (সব বিষয় ও প্রশ্নের ধরনের জন্য Gemini API কল ও ৫০০ অক্ষরের সীমা যাচাই করে)
- `vercel.json` — Vite বিল্ড ও `/api/*` রাউটিং কনফিগারেশন
- `package.json` — ডিপেন্ডেন্সি ও বিল্ড স্ক্রিপ্ট
- `.env.example` — Environment Variable নমুনা

## ডেপ্লয় করার সহজ ধাপসমূহ

### ধাপ ১: GitHub-এ কোড আপলোড করুন
১. আপনার GitHub অ্যাকাউন্টে একটি নতুন Repository তৈরি করুন (যেমন: `study-with-ai`)।
২. প্রজেক্টের সব ফাইল সেখানে পুশ করুন:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Study with AI"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/study-with-ai.git
   git push -u origin main
   ```
> **সতর্কতা:** `.env` বা আপনার আসল API Key কখনোই GitHub-এ আপলোড করবেন না।

### ধাপ ২: Vercel-এ প্রজেক্ট Import করুন
১. [vercel.com](https://vercel.com)-এ যান এবং **Continue with GitHub** দিয়ে লগইন করুন।
২. **Add New… → Project** বাটনে ক্লিক করুন।
৩. আপনার `study-server` রিপোজিটরিটি সিলেক্ট করে **Import** ক্লিক করুন।

### ধাপ ৩: Environment Variables সেট করুন
Vercel-এর **Configure Project** পেজে (অথবা ডেপ্লয়ের পর **Settings → Environment Variables**-এ) নিচের ভ্যারিয়েবলগুলো যোগ করুন:

| Name | Value | বাধ্যতামূলক? |
| --- | --- | --- |
| `GEMINI_API_KEY` | আপনার Gemini API Key | হ্যাঁ |
| `GEMINI_MODEL` | `gemini-helium` (অথবা পছন্দের মডেল) | না (ডিফল্ট: `gemini-helium`) |

> **মনে রাখবেন:** `VITE_GEMINI_API_KEY` ব্যবহার করবেন না। অবশ্যই `GEMINI_API_KEY` নামেই দিন যাতে কী শুধু সার্ভারেই নিরাপদ থাকে।

### ধাপ ৪: Deploy করুন
১. Framework Preset হিসেবে **Vite** সিলেক্ট থাকবে (`vercel.json` স্বয়ংক্রিয়ভাবে `npm run build` এবং `dist` সেট করবে)।
২. **Deploy** বাটনে ক্লিক করুন।
৩. ১–২ মিনিটের মধ্যে আপনার সাইট লাইভ হয়ে যাবে এবং `/api/ask` Vercel Serverless Function হিসেবে কাজ করবে।

## লোকালে চালানোর নিয়ম
```bash
npm install
cp .env.example .env
# .env ফাইলে আপনার GEMINI_API_KEY বসান
npm run dev
```
এরপর ব্রাউজারে `http://localhost:3000` ওপেন করুন।
