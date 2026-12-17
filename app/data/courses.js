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
];
