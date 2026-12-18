# Privacy, Security & Fair Play Engineering Plan
**P00:** تطبيق محلي تجريبي، لا accounts، لا network telemetry، لا بيانات شخصية مطلوبة، ولا محرك موزع مع التطبيق. هذه ليست سياسة خصوصية منشورة أو شهادة امتثال قانوني.

## Data minimization
| البيانات | الغرض | مكان/زمن الحفظ المقترح |
|---|---|---|
| session events والفن واللغة | تشغيل محلي واستئناف | IndexedDB في P01/P08؛ حذف/export محلي، raw game ملك المستخدم |
| attempts/skill evidence | التدريب المتكيف | local by default؛ sync اختياري لاحق، consent version |
| engine request FEN | تحليل/خصم | Worker محلي؛ لا إرسال افتراضي إلى خادم |
| diagnostics | إصلاح أداء وأخطاء | تجميع minimal، opt-in، remove identifiers؛ لا raw private PGN |
| حساب ومصادقة | P08/P09 اختياري | server موثوق؛ retention محددة بعد مراجعة قانونية وموافقة |
| public matches/rating | P09 | فصل مجموعات التصنيف، policy visibility/delete وappeals |

لا نطلب عنواناً أو هاتفاً أو موقعاً من أجل اللعب. لا نربط نتائج دراسة أو لقب ببيانات حساسة، ولا نعد بزيادة Elo. اختر retention محددة لكل جدول في P08؛ وفّر export/delete قبل حسابات عامة. تحقق من قواعد خصوصية الأطفال والمتاجر والولايات المعنية قبل إضافة تواصل اجتماعي أو حسابات للقُصّر؛ لا public chat في scope الأساسي.

## Threat model and gates
| الخطر | التحكم المقترح | المرحلة |
|---|---|---|
| تنفيذ محتوى PGN/comments أو imports خبيثة | text-only rendering؛ schema/size/variation caps؛ no raw HTML | P01 |
| stale moves/duplicate requests | revision and event idempotency؛ reject closed states؛ لا client time authoritative | P01/P09 |
| فساد local storage | event log + checksum/version + transactional checkpoint؛ export recovery | P01/P08 |
| worker deadlock/stale bestmove | bounded search, stop/drain or terminate, generation, verify legal | P02 |
| تحليل مضلل | verified facts and legal PV؛ fallback، report/review | P04 |
| XSS/dependency compromise | CSP، no arbitrary remote scripts، lock and npm ci، audit، license/dependency review؛ no secrets | مستمر |
| unauthorized access to private games | authz per object، signed session، minimal logs، access tests | P08/P09 |
| engine assistance in live ranked | PVP mode trust boundary، deny live review endpoints، no AI in rated pool، no assistance UI | P09 |
| false accusation of cheating | statistical flags only، reviewer + appeal، no covert surveillance | P09 |
| user burnout/false learning promises | limits and recommendations transparent، no manipulative streak penalties | P03/P07 |

## Deployment restrictions
Vite dev server loopback only in P00. Test server reads only local build/explicit fixture. Never expose dev server publicly. Production content security policy and HTTPS to be reviewed on deployment; do not claim CSP setup now. GitHub private unchanged. CI uses read-only repository token and no secrets in evidence; no credentials or local private paths in committed logs.
External engine browser probe serves preinstalled artifacts only on loopback while test runs. No engine binary in project history. Do not accept untrusted path input or run web-provided commands in production.

## Acceptance
P00 audit snapshot is point-in-time only. Later release gates: dependency scanner SBOM/provenance; privacy threat review; tests for delete/export; XSS/CSRF/authz as applicable; service abuse limits, ranked isolation and independent security test. Unresolved P0/P1 prevent release.
