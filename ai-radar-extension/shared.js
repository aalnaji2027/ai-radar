// Shared with the AI Radar site
const KINDS = [
  [/\bmcp\b|model context protocol/, "يربط الذكاء الاصطناعي ببرامج أخرى"],
  [/\bskills?\b/, "مهارات جاهزة للمساعد الذكي"],
  [/\brag\b|retrieval|knowledge[- ]base/, "يجيب من ملفاتك"],
  [/\bcoding|code[- ](agent|review|generation|assistant)/, "مساعد برمجة"],
  [/\bagents?\b|agentic/, "وكيل ينفذ مهام"],
  [/\bollama\b|local[- ](first|llm|ai)|self[- ]hosted|llama\.?cpp/, "يعمل على جهازك"],
  [/workflow|automation|\bn8n\b/, "أتمتة مهام"],
  [/\bvideos?\b/, "فيديو"],
  [/image[- ](generation|editing)|text-to-image|diffusion|comfyui/, "صور"],
  [/\bvoice\b|speech|\btts\b|\basr\b|\baudio\b/, "صوت وكلام"],
  [/chatbot|chat[- ](app|ui)/, "دردشة"],
  [/tutorial|textbook|course|awesome|learning-resources|\bguide\b/, "تعليم ومراجع"],
  [/security|pentest|vulnerabilit/, "أمن معلومات"],
  [/benchmark|evaluation/, "قياس أداء النماذج"],
];

function kindsOf(repo) {
  const text = [repo.name, repo.description, ...(repo.topics || [])].join(" ").toLowerCase();
  return KINDS.filter(([pattern]) => pattern.test(text)).slice(0, 3).map(([, label]) => label);
}

function explainPrompt(repo) {
  return `اشرح لي هذا المشروع بالعربي وببساطة: ${repo.html_url}
افتح الرابط واقرأ الـ README أولًا، ثم أجب باختصار:
1. ماذا يعمل؟
2. مثال عملي على استخدامه.
3. لمن يفيد؟
4. ماذا أحتاج لتشغيله؟ وهل هو مجاني؟
5. هل فيه ما يدعو للحذر قبل تثبيته؟
إذا لم تستطع فتح الرابط فقل ذلك ولا تخمّن.`;
}
