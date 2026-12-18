# Architecture & Engineering Contracts — P00/P01
القرارات مصممة لمشروع قابل للنمو لا microservices مبكرة. P00 spike تحت spikes/p00; P01 ينقل فقط الأجزاء التي تثبت توافقها مع العقد إلى وحدات production.

## فصل الوحدات واتجاه التبعية
```text
apps/web (React board, screens, a11y, i18n)
   -> application/game-session (state machine + commands)
      -> domain/rules (pure port, chess.js adapter)
      -> domain/clock (injected monotonic time)
      -> storage/port (events + snapshot, local IndexedDB)
   -> application/learning (P03, skill evidence + schedule)
   -> engine/port (P02, async Worker / UCI, no direct mutation)
   -> review/port (P04, verified facts + explain)
domain has no React, DOM, Worker, storage or network dependencies.
```
P00 لا يخلق جميع المجلدات فارغة. اعتمد أسماء الوحدات عند P01، مع import boundary check في CI. مستقبل PVP: server authoritative session يعيد استعمال domain contract بعد مراجعة الانحرافات. لا تنفيذ API عام الآن.

## عقود نموذجية (مواصفات لا كود إنتاج)
- MoveIntent: sessionId, requestId(UUID), expectedRevision, from, to, optional promotion; actor من context، لا يثق بclient turn/time.
- MoveCommitted: sessionId, seq, san, uci, resulting FEN, positionKey, clocks, terminal result/reason, committed monotonic offset + UTC audit timestamp.
- MoveRejected: reason code (stale, wrong actor/turn, illegal, terminal, timeout, promotion required, storage error)، current revision. لا تغيير حالة عند rejected.
- GameSnapshot: rulesetVersion, startFen, moves, currentFen, keys/history, clocks, status, hash, schemaVersion. snapshot derived but cache, event-log authoritative.
- StoragePort: load(id), commit(expectedSeq,event,snapshot), export(id), delete(id); transactional، fail closed وتوضيح recovery.
- EngineRequest: requestId, sessionId, generation, fen, purpose (practice/opponent/review), limit (nodes/movetime), engineProfileHash. EngineResult: requestId, generation, sourceFenHash, pv, score {cp|mate, perspective}, bestmove, truncated, config.
- CoachFact: ruleVerifiedMove, position, evidence, motifTag, confidence, alternatives; لا free-form instruct للحركة دون legal replay.

## Worker lifecycle (P02)
- `uninitialized -> starting -> ready -> searching -> draining -> ready` أو failed. handshake uci/uciok ثم isready/readyok؛ readiness لا تعني انتهاء search.
- one active search لكل engine instance. عند cancel: ارسال stop، انتظار bestmove ضمن deadline، تجاهل النتيجة القديمة باستخدام generation token، ثم isready. عند timeout terminate/recreate. لا يبدأ search جديد قبل drain أو worker جديد. UCI لا يحمل request IDs؛ bridge يضيفهما ويمنع stale.
- budget threads=1، hash low start، nodes أو movetime محدود، cache keys version+FEN+purpose+options، توقف الخلفية. قياس memory/frame/battery على الأجهزة.
- Test P00: process probe وbrowser Worker منفصلان، وقف go infinite ثم بحث بعد drain، validate legal. لا AI يلعب فعلياً داخل التطبيق.

## State and UI accessibility
- board grid coordinates مستقلة عن RTL؛ orientation parameter فقط. خط عربي مرخص بعد اختيار الفن؛ P00 system fallback، لا asset production.
- Component state local للعرض فقط؛ actual move commit من GameSession. keyboard arrows roving tabindex، Enter/Space، signalled focus، Escape cancel، promotion focus management في P01، legal target غير معتمد على اللون وحده.
- theme tokens + CSS variables؛ reduced-motion؛ non-modal error/feedback، game status/timing announced as appropriate لا spam لكل frame. اختبار قارئ شاشة يدوي في P01/P05.
- توثيق FEN/PGN inputs؛ لا eval أو إدخال HTML غير موثوق.
- Unit tests domain، integration seam، browser E2E، manual/a11y، performance raw traces. قواعد code style: TS strict، no implicit any، noUncheckedIndexedAccess، contract errors، small testable modules؛ no secrets.
- ممنوع ادعاء PASS لبند غير منفذ. commit له نطاق واحد وتقرير gate. لا إضافة package بلا سبب وترخيص وlock؛ لا vendored binary.

## قرارات معلقة
Data backend، account auth، online rated policy، content rights، اختيار license للمشروع الأصلي، final app identity، iOS/Android packaging، 3D. لا deployment ولا long-running service في P00.
