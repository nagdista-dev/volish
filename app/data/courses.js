/* app/data/courses.js — the Courses catalogue (window.VS_COURSES).
   ------------------------------------------------------------------
   A course is a free YouTube playlist VOLISH has chosen, copied here
   once with its lessons in playlist order. VOLISH hosts nothing: the
   videos stay on YouTube (the watch page embeds them only when the
   learner presses play, and always links out), and progress is the
   learner's own, on their device (core/courses.js math, store.js
   persistence). Course and lesson titles are the creator's own words,
   shown in <bdi> exactly as published, Arabic titles included.

   Adding a course (the founder sends a playlist link):
     yt-dlp --flat-playlist -J "<playlist url>"
   then copy id/title/seconds per entry into a new course object below
   (seconds is the entry duration), set the playlist id, channel,
   skills and `language` (the language the course is taught in —
   "Arabic" or "English" so far; it is a badge, an info row and,
   once courses in more than one language exist, a browse filter),
   and give the course one honest `blurb` line in English.
   Lesson ids are the 11-character YouTube video ids; order here is
   the order a learner meets them. Check the built page afterwards:
   python3 tools/build.py, then the Courses screens in screenshots. */
window.VS_COURSES = [
  {
    id: "conversation-level-1",
    playlistId: "PLp22-4PivYmKp2aC7PI7K0POsf812xLBN",
    title: "تعلم المحادثة باللغة الانجليزية - كورس المحادثة - المستوى الاول",
    channel: "ZAmericanEnglish",
    channelId: "UCHrD4qdeQc1BbpG6EPqDBcA",
    skills: ["Speaking", "Listening"],
    language: "Arabic",
    level: "Beginner",
    blurb: "Short everyday English conversations — at the airport, on the plane, shopping, the weather, the museum and saying goodbye.",
    description: "كورس المحادثات الانجليزية. كورس تعليم المحادثة باللغة الإنجليزية. كورس المحادثة الانجليزية. تعلم المحادثة باللغة الإنجليزية. كورسات تعليم المحادثة. محادثات إنجليزية مترجمة",
    lessons: [
      { id: "82a1udwePtk", seconds: 670, title: "تعلم المحادثة الإنجليزية : محادثة إنجليزية في المطار : ١" },
      { id: "v7S1q845FMk", seconds: 762, title: "محادثة إنجليزية في الطائرة : تعلم المحادثة الانجليزية للمبتدئين : ٢" },
      { id: "XGUi081D_xk", seconds: 1064, title: "محادثة باللغة الإنجليزية : محادثة مع ظابط الجوازات في المطار : ٣" },
      { id: "JDgnAh9WtNQ", seconds: 808, title: "محادثة إنجليزي استقبال شخص من المطار : تعلم المحادثة الإنجليزية للمبتدئين : ٤" },
      { id: "TrKt19UuJJc", seconds: 920, title: "محادثة إنجليزية عن الملابس والتسوق : تعلم المحادثة الإنجليزية : ٥" },
      { id: "8zjKLXCNr3Q", seconds: 944, title: "محادثة عن التسوق والغلاء : كورس تعلم المحادثة الإنجليزية : ٦" },
      { id: "obiiXJ5vhes", seconds: 1098, title: "محادثة إنجليزية عن الطقس : كورس تعلم المحادثة الإنجليزية للمبتدئين : ٧" },
      { id: "9La3dZ0ZCLI", seconds: 808, title: "محادثة إنجليزية عن المتحف : كورس تعلم المحادثة للمبتدئين : ٨" },
      { id: "zTSv5DIKhB8", seconds: 850, title: "محادثة بالانجليزي عن الوداع : تعلم المحادثة الانجليزية : ٩" },
    ],
  },
  {
    id: "phonetics-level-1",
    playlistId: "PLp22-4PivYmIiXGqtQMrfE_tzmqE6r7Tc",
    title: "كورس الصوتيات تعلم نطق الحروف الانجليزية بشكل صحيح :  المستوى الأول",
    channel: "ZAmericanEnglish",
    channelId: "UCHrD4qdeQc1BbpG6EPqDBcA",
    skills: ["Speaking", "Listening"],
    language: "Arabic",
    level: "Beginner",
    blurb: "English sounds and clear pronunciation from zero — every letter in American English, plus the words learners find hardest to say.",
    description: "شرح الصوتيات والنطق الصحيح في اللغة الانجليزية : تعلم نطق الحروف الانجليزية: كورس شامل لتعلم اللغة الانجليزية من الصفر للمبتدئين",
    lessons: [
      { id: "804e5iDYzSc", seconds: 856, title: "تعلم الإنجليزية من الصفر حرفياً مع كورس الصوتيات وتعلم كيفية النطق الصحيح للحروف" },
      { id: "DTZAQ9B1yIU", seconds: 882, title: "كورس الصوتيات: تعلم نطق الحروف الإنجليزية بشكل صحيح: كورس شامل للمبتدئين 2" },
      { id: "ac0rDm-G2wM", seconds: 768, title: "كورس الصوتيات: تعلم نطق الحروف الإنجليزية بشكل صحيح: كورس شامل للمبتدئين 3" },
      { id: "Lc7tVqD1Xl4", seconds: 603, title: "كورس الصوتيات : تعلم نطق الحروف الانجليزية بشكل صحيح : كورس شامل للمبتدئين 4" },
      { id: "Shn-VnocabE", seconds: 746, title: "كورس الصوتيات: تعلم نطق الحروف الإنجليزية بشكل صحيح: كورس شامل للمبتدئين 5" },
      { id: "AH5S0i3PJ00", seconds: 926, title: "كورس الصوتيات : تعلم نطق الحروف الانجليزية بشكل صحيح : كورس شامل للمبتدئين 6" },
      { id: "fDD0qKMw1iQ", seconds: 973, title: "كورس الصوتيات: تعلم نطق الحروف الإنجليزية بشكل صحيح: كورس شامل للمبتدئين 7" },
      { id: "JuMgujNb4sI", seconds: 1069, title: "دورة الصوتيات: تعلم نطق الحروف الإنجليزية بشكل صحيح: دورة شاملة للمبتدئين 8" },
      { id: "bnu4lt5g5RU", seconds: 1103, title: "نطق حرف R في اللغة الانجليزية:  تعلم نطق الحروف الانجليزية بشكل صحيح : كورس شامل للمبتدئين 9" },
      { id: "Gc17j2Jj46Y", seconds: 887, title: "كورس الصوتيات : تعلم نطق الحروف الإنجليزية بشكل صحيح : كورس شامل للمبتدئين 10" },
      { id: "zbKiMyIYQP8", seconds: 1418, title: "كورس الصوتيات: تعلم نطق الحروف الإنجليزية بشكل صحيح: كورس شامل للمبتدئين 11" },
      { id: "HYy3zN4JN3Q", seconds: 1441, title: "كيف تنطق الكلمات الإنجليزية بشكل صحيح: كورس شامل لتعلم الصوتيات في اللغة الإنجليزية 12" },
      { id: "T5CWmfET7vY", seconds: 1470, title: "كلمات انجليزية صعبة النطق باللهجة الامريكية واللهجة البريطانية : الحلقة 13 من كورس الصوتيات" },
      { id: "R_lxkkzyUqw", seconds: 630, title: "كورس الصوتيات: تعلم نطق الحروف الإنجليزية بشكل صحيح - دورة شاملة للمبتدئين 14" },
    ],
  },
];
