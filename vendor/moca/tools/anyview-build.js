/* ═══ MOCA AnyView 단품 빌드 ═══════════════════════════════════════════════════════
 * MOCA 뷰어 8종 + 통합 진입점(openFileViewer)을 "MOCA 를 안 쓰는 사이트"에서도 쓸 수 있게
 * 독립 배포 폴더(dist-anyview/)로 뽑아낸다.
 *
 *   node src/main/webapp/vendor/moca/tools/anyview-build.js
 *
 * ★ 단일 소스 원칙 — 여기서 새 코드를 쓰지 않는다. 엔진 dist(빌드 산출물)를 그대로 담고,
 *   얹는 것은 부트 프렐류드(mconfig)와 파사드(window.MocaAnyView) 뿐이다.
 *   따라서 뷰어를 고치면 build-dist → anyview-build 순으로 돌리면 단품도 같이 좋아진다.
 *
 * 라이선스 — MIT(엔진과 같다). 토큰·검증 없음. 패키지에 LICENSE 를 함께 담는다.
 *
 * 산출물(dist-anyview/ — gitignore, zip 으로 전달):
 *   anyview.js            부트: mconfig 자동 설정(스크립트 위치 기준) + 엔진 코어 + MocaAnyView 파사드
 *   moca/js|plugins/      엔진 dist (minify)
 *   moca/css|images/      테마·아이콘 (뷰어가 mocaHome 기준으로 스스로 주입)
 *   vendor/               PDF.js·Viewer.js·SheetJS·JSZip·docx-preview·pptx-preview·hwp.js
 *   demo/                 엔진 없는 단독 데모(index.html + 샘플 파일)
 */
'use strict';

const fs = require('fs');
const path = require('path');

const MOCA = path.join(__dirname, '..');                    // vendor/moca
const WEBVENDOR = path.join(MOCA, '..');                    // webapp/vendor
const OUT = path.join(MOCA, 'dist-anyview');

/* 담을 벤더 — 뷰어 8종이 지연 로드로 요구하는 것 전부(경로는 _vendorSrc/_componentSrc 와 일치해야 한다) */
const VENDORS = ['pdfjs_6.2.108', 'viewerjs_1.12.0', 'sheetjs_0.20.3', 'jszip_3.10.1',
                 'docx-preview_0.4.0', 'pptx-preview_1.0.7', 'hwpjs_0.0.3'];

/* 데모 샘플 — system/demo/files 에서 가져온다(전부 팀모카 자체 제작이라 재배포 가능) */
const SAMPLES = ['moca-sample.hwpx', 'moca-sample.hwp', 'sample-request.docx', 'sample-sales.xlsx',
                 'sample-deck.pptx', 'sample-app.log', 'sample-euckr.txt', 'sample-config.xml',
                 'sample-page.html'];

function rmrf(p) { if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true }); }
function cpDir(src, dst) {
    fs.mkdirSync(dst, { recursive: true });
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
        const s = path.join(src, e.name), d = path.join(dst, e.name);
        e.isDirectory() ? cpDir(s, d) : fs.copyFileSync(s, d);
    }
}
function sizeOf(p) {
    let n = 0;
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
        const f = path.join(p, e.name);
        n += e.isDirectory() ? sizeOf(f) : fs.statSync(f).size;
    }
    return n;
}
const mb = (n) => (n / 1048576).toFixed(1) + 'MB';

/* ── 0. 전제 확인 ── */
const DIST = path.join(MOCA, 'dist');
if (!fs.existsSync(path.join(DIST, 'js', 'moca.js'))) {
    console.error('dist 가 없습니다 — 먼저 build-dist.js 를 실행하세요.');
    process.exit(1);
}

const KEEP_JS = ['viewgrid.js', 'textviewer.js', 'popup.js'];   // grid.js(업무용)는 싣지 않는다 — 엑셀은 viewgrid(§81-1)

/* ★ dist 가 **낡았는지**까지 본다 — 위 0절은 존재만 확인한다(2026-08-31 신설).
   존재만 보면 옛 산출물로 조용히 패키징된다. 실제로 겪었다: textviewer 를 고치고 dist 를 안 돌린
   채로 두면 css 는 원본에서 바로 복사돼 새것인데 js 는 dist 의 이틀 전 것이 실려,
   「HTML 소스가 한 줄로 뭉치는」 옛 동작이 그대로 고객에게 나간다.
   빌드는 성공하고 뷰어도 정상으로 떠서 **아무도 알려주지 않는 종류의 사고**다.
   css·images 는 원본에서 직접 복사하므로 이 검사의 대상이 아니다(항상 최신). */
{
    const stale = [];
    const check = (srcDir, distDir, files) => {
        for (const f of files) {
            const s = path.join(srcDir, f), d = path.join(distDir, f);
            if (!fs.existsSync(s)) continue;
            if (!fs.existsSync(d)) { stale.push(f + '  (dist 에 없음)'); continue; }
            if (fs.statSync(s).mtimeMs > fs.statSync(d).mtimeMs) stale.push(f);
        }
    };
    const plugins = fs.readdirSync(path.join(MOCA, 'plugins')).filter(f => f.endsWith('.js'));
    check(path.join(MOCA, 'js'), path.join(DIST, 'js'), KEEP_JS.concat(['moca.js']));
    check(path.join(MOCA, 'plugins'), path.join(DIST, 'plugins'), plugins);
    if (stale.length) {
        console.error('dist 가 원본보다 낡았습니다 — 먼저 build-dist.js 를 실행하세요.');
        console.error('  낡은 파일: ' + stale.join(', '));
        console.error('  node ' + path.relative(process.cwd(), path.join(MOCA, 'tools', 'build-dist.js')));
        process.exit(1);
    }
}

/* ── 1. 골격 + 엔진 dist 복사 ──
   ★ js 는 뷰어가 실제로 지연 로드하는 것만 담는다(_componentSrc 실측 — 2026-08-28 다이어트):
     grid.js(excelviewer) · textviewer.js · popup.js(모달·zip 미리보기).
   전체를 담으면 폼·MDI·위젯 등 MOCA 본체가 통째로 딸려 나간다 — 단품에 엔진을 실어 보내지 않는다.
   (코어 moca.js 는 anyview.js 에 합본되므로 여기 두지 않는다. 그래도 남는 grid 는 엑셀 뷰어의
    배포 필수 부품이다.) */
rmrf(OUT);
fs.mkdirSync(path.join(OUT, 'moca', 'js'), { recursive: true });
for (const f of KEEP_JS) fs.copyFileSync(path.join(DIST, 'js', f), path.join(OUT, 'moca', 'js', f));
cpDir(path.join(DIST, 'plugins'), path.join(OUT, 'moca', 'plugins'));
cpDir(path.join(MOCA, 'css'), path.join(OUT, 'moca', 'css'));
cpDir(path.join(MOCA, 'images'), path.join(OUT, 'moca', 'images'));

/* ── 2. 벤더 복사 ── */
for (const v of VENDORS) {
    const src = path.join(WEBVENDOR, v);
    if (!fs.existsSync(src)) { console.error('벤더가 없습니다: ' + v); process.exit(1); }
    cpDir(src, path.join(OUT, 'vendor', v));
}

/* ── 3. anyview.js — 부트 프렐류드 + 엔진 코어 + 파사드 ── */
const prelude = `/* MOCA AnyView — https://teammoca.co.kr · MIT License */
(function () {
    var s = document.currentScript;
    var base = (s && s.src) ? s.src.split('?')[0].replace(/\\/[^\\/]*$/, '') : '.';
    window.mconfig = window.mconfig || {};
    mconfig.mocaHome   = mconfig.mocaHome   || base + '/moca';
    mconfig.vendorHome = mconfig.vendorHome || base + '/vendor';
})();
`;
const facade = `
/* ── MOCA AnyView 공개 API ─────────────────────────────────────────────
 *   MocaAnyView.open(el, {url, name})   지정 영역에 파일 형식에 맞는 뷰어를 연다(교체 포함)
 *   MocaAnyView.openModal({url, name})  레이어 모달로 연다
 *   MocaAnyView.typeFor(name)           담당 뷰어 타입(문자열) — 바이너리 확실이면 null
 * 반환: open/openModal 은 열었으면 true, 확장자만으로 바이너리 확실(exe·mp4 등)이면 false(내려받기 폴백은 호출측 몫) */
window.MocaAnyView = {
    open:      function (el, opt) { opt = opt || {}; return moca.$g.openFileViewer({ url: opt.url, name: opt.name, target: el }); },
    openModal: function (opt)     { return moca.$g.openFileViewer(opt || {}); },
    typeFor:   function (name)    { return moca.$g.viewerTypeForFile(name); }
};
`;
fs.writeFileSync(path.join(OUT, 'anyview.js'),
    prelude + fs.readFileSync(path.join(DIST, 'js', 'moca.js'), 'utf8') + '\n' + facade);

/* ── 4. 데모 ── */
fs.mkdirSync(path.join(OUT, 'demo', 'files'), { recursive: true });
for (const f of SAMPLES) {
    const src = path.join(MOCA, '..', '..', 'system', 'demo', 'files', f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, 'demo', 'files', f));
}
for (const f of ['sample-drawing.svg', 'sample-scan.svg']) {
    const src = path.join(MOCA, '..', '..', 'system', 'demo', 'images', 'sample', f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, 'demo', 'files', f));
}
/* PDF·ZIP 샘플은 데모 목록(system/demo/files)에 없어 전용 자산에서 가져온다 */
for (const f of ['sample-note.pdf', 'sample-archive.zip']) {
    fs.copyFileSync(path.join(__dirname, 'anyview-assets', f), path.join(OUT, 'demo', 'files', f));
}

fs.writeFileSync(path.join(OUT, 'demo', 'index.html'), `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MOCA AnyView — 단독 데모</title>
<link rel="stylesheet" href="../moca/css/moca.css">
<style>
  html, body { height: 100%; margin: 0; }
  body { display: flex; flex-direction: column; font-family: system-ui, sans-serif; background: var(--c-bg, #0f1a23); color: var(--c-text, #e8eaed); }
  header { flex: 0 0 auto; padding: 12px 16px; border-bottom: 1px solid var(--c-border, #333); display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  header b { margin-right: 8px; }
  header button { padding: 6px 10px; cursor: pointer; background: var(--c-surface, #1b2430); color: inherit; border: 1px solid var(--c-border-dark, #444); border-radius: 4px; }
  header button:hover { border-color: var(--c-primary, #0ff); }
  #view { flex: 1 1 auto; min-height: 0; margin: 10px; }
</style>
</head>
<body>
<header>
  <b>MOCA AnyView</b>
  <span id="btns"></span>
  <input type="file" id="pick" style="margin-left:auto">
</header>
<div id="view"></div>

<script src="../anyview.js"></script>
<script>
  var FILES = ['sample-note.pdf','moca-sample.hwpx','moca-sample.hwp','sample-request.docx','sample-sales.xlsx',
               'sample-deck.pptx','sample-app.log','sample-euckr.txt','sample-config.xml',
               'sample-page.html','sample-drawing.svg','sample-archive.zip'];
  var wrap = document.getElementById('btns');
  FILES.forEach(function (f) {
    var b = document.createElement('button');
    b.textContent = f.replace(/^(moca-)?sample-?/, '') || f;
    b.onclick = function () { MocaAnyView.open(document.getElementById('view'), { url: 'files/' + f, name: f }); };
    wrap.appendChild(b);
  });
  /* 내 파일 열기 — 서버 업로드 없이 브라우저에서 바로(blob) */
  document.getElementById('pick').addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (f) MocaAnyView.open(document.getElementById('view'), { url: URL.createObjectURL(f), name: f.name });
  });
</script>
</body>
</html>
`);

fs.writeFileSync(path.join(OUT, 'README.txt'), `MOCA AnyView
================================
브라우저 문서 뷰어 — PDF·이미지·워드·엑셀·PPT·한글(HWPX/HWP)·압축·텍스트/소스.
서버 변환 없이 클라이언트에서 바로 열립니다. MIT License · https://teammoca.co.kr

쓰는 법:
  <script src="anyview/anyview.js"></script>
  ...
  MocaAnyView.open(영역요소, { url: 파일URL, name: '파일명.hwpx' });     // 화면 속 영역에
  MocaAnyView.openModal({ url: 파일URL, name: '파일명.pdf' });           // 레이어 모달로

주의:
  - 파일 URL 은 같은 도메인(same-origin)이어야 합니다. 외부 파일은 서버 프록시를 두세요.
  - 영역(el)의 높이는 사용하는 쪽이 정합니다(높이가 있는 자리에 두세요).
  - demo/ 폴더를 웹서버로 서빙해 동작을 확인할 수 있습니다(file:// 로는 브라우저가 fetch 를 막습니다).
`);

fs.copyFileSync(path.join(MOCA, 'LICENSE'), path.join(OUT, 'LICENSE'));
const total = sizeOf(OUT);
console.log('MOCA AnyView 빌드 완료' + ' → ' + OUT);
console.log('  moca/   ' + mb(sizeOf(path.join(OUT, 'moca'))) + '   vendor/ ' + mb(sizeOf(path.join(OUT, 'vendor')))
          + '   demo/ ' + mb(sizeOf(path.join(OUT, 'demo'))) + '   합계 ' + mb(total));
