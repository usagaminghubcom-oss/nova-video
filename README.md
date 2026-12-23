# Nova Video

Live: https://usagaminghubcom-oss.github.io/nova-video/

प्रॉम्प्ट लिहा (मराठी / हिंदी / English) → बटण दाबा → ~10 सेकंदाचा व्हिडिओ फोनवरच चालतो आणि डाउनलोड होतो. मोफत, की नाही, सर्व्हर नाही.

## कसं चालतं
1. खरा AI व्हिडिओ (आधी): मोफत सार्वजनिक GPU डेमो स्पेस थेट ब्राउझरमधून Gradio API ने कॉल होतात (Wan 2.2 14B, LTX 2.3, LTX Video Fast).
2. फॉलबॅक — AI चित्र + कॅमेरा मोशन: 4-6 AI चित्रं (FLUX schnell / Pollinations) आणि canvas वर zoom-pan, क्रॉसफेड, लाइट स्वीप, ग्रेन — MediaRecorder ने 10 सेकंदाचा क्लिप. स्पष्ट लेबल: खरा AI व्हिडिओ नाही.
3. भाषांतर: मराठी/हिंदी प्रॉम्प्ट आधी इंग्रजीत (MyMemory → Pollinations text).

## मर्यादा (खरी)
- Hugging Face ZeroGPU: न लॉगिन केलेल्या वापरकर्त्याला दररोज ~2 मिनिटं GPU कोटा (IP मागे). साधारण 1-2 खरे व्हिडिओ दिवसाला; नंतर फॉलबॅक.
- Pollinations मोफत इमेज: 45 सेकंदात एक, 768px, कोपऱ्यात छोटा लोगो.
- खरा व्हिडिओ 5-10 सेकंद, 480-512p. साउंड फक्त LTX 2.3 मध्ये.
- रेकॉर्डिंग ब्राउझरमध्ये: Android Chrome वर webm (किंवा mp4 जर सपोर्ट असेल), Safari/iPhone वर mp4.

Footer: Made by Rohan Thakare
