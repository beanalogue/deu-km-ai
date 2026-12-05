/**
 * 동의대 한의대 AI 허브 — 1단계 백엔드 (Google Sheets + Apps Script Web App)
 *
 * 배포: 배포 > 새 배포 > 웹 앱 / 실행: 나 / 액세스: 모든 사용자
 * 스크립트 속성: SPREADSHEET_ID, ADMIN_PIN
 */

var DEFAULT_SHEET_ID = '1CXHXOQR4dLOGli15LGb0umhB9xDfk_bQ9OTpYop68K0';

var TABS = {
  Gems: ['id', 'title', 'tagline', 'author', 'role', 'category', 'aiStage', 'official', 'link', 'prompt', 'usage', 'tags', 'likes', 'createdAt', 'questions', 'runs', 'demo'],
  Likes: ['id', 'gemId', 'device', 'createdAt'],
  Materials: ['id', 'room', 'title', 'type', 'author', 'url', 'note', 'createdAt'],
  Posts: ['id', 'grade', 'author', 'title', 'body', 'createdAt', 'kind'],
  Comments: ['id', 'postId', 'author', 'body', 'createdAt'],
  Clubs: ['id', 'name', 'category', 'description', 'recruiting', 'contact', 'intro', 'activity', 'meet', 'leaderName', 'leaderEmail'],
  ClubApps: ['id', 'clubId', 'name', 'studentId', 'grade', 'motivation', 'status', 'createdAt', 'email', 'device', 'decidedAt', 'memo'],
  Rooms: ['id', 'no', 'name', 'floor', 'capacity', 'active', 'hours', 'note'],
  Reservations: ['id', 'roomId', 'date', 'start', 'end', 'purpose', 'applicant', 'dept', 'phone', 'status', 'createdAt', 'memo'],
  Ideas: ['id', 'title', 'body', 'author', 'createdAt', 'votes'],
  IdeaVotes: ['id', 'ideaId', 'device', 'createdAt'],
  Notices: ['id', 'kind', 'title', 'body', 'url', 'source', 'updatedAt'],
  Meta: ['key', 'value']
};

function props_() { return PropertiesService.getScriptProperties(); }
function sheetId_() {
  var id = props_().getProperty('SPREADSHEET_ID') || DEFAULT_SHEET_ID;
  if (!id) throw new Error('SPREADSHEET_ID 스크립트 속성이 없습니다');
  return id;
}
function adminPin_() { return props_().getProperty('ADMIN_PIN') || '3305'; }

function ss_() { return SpreadsheetApp.openById(sheetId_()); }

function sheet_(name) {
  var s = ss_().getSheetByName(name);
  if (!s) {
    s = ss_().insertSheet(name);
    s.appendRow(TABS[name]);
    s.setFrozenRows(1);
  }
  return s;
}

/* 시트 머리글을 스키마(TABS)와 맞춥니다.
   없는 칸은 시트 끝에 덧붙이므로, 새 칸(questions·runs·demo 등)을 쓰기 전에
   운영자가 시트를 손으로 고치지 않아도 됩니다. 한 실행 안에서는 한 번만 읽습니다. */
var HEAD_CACHE_ = null;

function header_(name) {
  if (!HEAD_CACHE_) HEAD_CACHE_ = {};
  if (HEAD_CACHE_[name]) return HEAD_CACHE_[name];
  var sh = sheet_(name);
  var last = sh.getLastColumn();
  var head = last ? sh.getRange(1, 1, 1, last).getValues()[0].map(function (v) { return String(v).trim(); }) : [];
  return ensureHead_(name, sh, head);
}

/* 머리글을 TABS 스키마에 맞추고, 맞춘 머리글을 이 실행 동안 기억합니다. */
function ensureHead_(name, sh, head) {
  var changed = false;
  (TABS[name] || []).forEach(function (k) {
    if (head.indexOf(k) < 0) { head.push(k); changed = true; }
  });
  if (changed && head.length) sh.getRange(1, 1, 1, head.length).setValues([head]);
  if (!HEAD_CACHE_) HEAD_CACHE_ = {};
  HEAD_CACHE_[name] = head;
  return head;
}

function colIndex_(name, colName) { return header_(name).indexOf(colName) + 1; }

function readTable_(name) {
  var sh = sheet_(name);
  var values = sh.getDataRange().getValues();
  var head = values.length ? values[0].map(function (v) { return String(v).trim(); }) : [];
  head = ensureHead_(name, sh, head);
  if (values.length < 2) return [];
  var out = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (String(row[0] || '') === '' && row.join('') === '') continue;
    var o = {};
    for (var c = 0; c < head.length; c++) o[head[c]] = row[c];
    out.push(o);
  }
  return out;
}

function appendRow_(name, obj) {
  var sh = sheet_(name);
  var head = header_(name);
  var row = head.map(function (k) { return obj[k] === undefined || obj[k] === null ? '' : obj[k]; });
  sh.appendRow(row);
  return obj;
}

function findRow_(name, id) {
  var sh = sheet_(name);
  var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (var i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 1;
  return -1;
}

function updateCell_(name, id, colName, value) {
  var sh = sheet_(name);
  var col = colIndex_(name, colName);
  var r = findRow_(name, id);
  if (r < 0 || col < 1) return false;
  sh.getRange(r, col).setValue(value);
  return true;
}

function nextId_(prefix) {
  return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function str_(v, max) {
  var s = String(v === undefined || v === null ? '' : v).trim();
  return max ? s.slice(0, max) : s;
}

function bool_(v) { return v === true || v === 'true' || v === 'TRUE' || v === 1 || v === '1'; }

/* demo 칸: TRUE면 1단계 시연용 예시 데이터. 비어 있으면 앱이 기본 예시 목록으로 판단합니다. */
function demo_(v) {
  if (v === '' || v === null || v === undefined) return '';
  return bool_(v) ? true : false;
}

function num_(v, d) { var n = Number(v); return isNaN(n) ? d : n; }

/* ---------------- HTTP ---------------- */

function doGet(e) {
  var p = e.parameter || {};
  var payload = {};
  if (p.payload) { try { payload = JSON.parse(p.payload); } catch (err) { payload = {}; } }
  payload.device = payload.device || p.device || '';
  payload.pin = payload.pin || p.pin || '';
  var out = route(p.action || 'ping', payload);
  if (p.callback) {
    return ContentService.createTextOutput(p.callback + '(' + JSON.stringify(out) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return json_(out);
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) { body = {}; }
  var payload = body.payload || {};
  payload.device = body.device || payload.device || '';
  payload.pin = body.pin || payload.pin || '';
  return json_(route(body.action || 'ping', payload));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ok_(data) { return { ok: true, data: data || {} }; }
function err_(msg) { return { ok: false, error: String(msg) }; }

function route(action, p) {
  try {
    if (action === 'ping') return ok_({ time: new Date().toISOString(), version: '2.0' });
    if (action === 'bootstrap') return ok_(bootstrap_(p));
    if (action === 'like') return ok_(like_(p));
    if (action === 'gem.run') return ok_(gemRun_(p));
    if (action === 'gem.create') return ok_(gemCreate_(p));
    if (action === 'material.create') return ok_(materialCreate_(p));
    if (action === 'post.create') return ok_(postCreate_(p));
    if (action === 'comment.create') return ok_(commentCreate_(p));
    if (action === 'club.apply') return ok_(clubApply_(p));
    if (action === 'club.decide') return ok_(clubDecide_(p));
    if (action === 'club.post.create') return ok_(clubPostCreate_(p));
    if (action === 'idea.create') return ok_(ideaCreate_(p));
    if (action === 'idea.vote') return ok_(ideaVote_(p));
    if (action === 'reserve.create') return ok_(reserveCreate_(p));
    if (action === 'admin.login') return adminLogin_(p);
    if (action === 'admin.decide') return ok_(adminDecide_(p));
    if (action === 'admin.room.save') return ok_(adminRoomSave_(p));
    return err_('알 수 없는 action: ' + action);
  } catch (e) {
    return err_(e && e.message ? e.message : e);
  }
}

/* ---------------- 읽기 ---------------- */

function bootstrap_(p) {
  var device = str_(p.device, 60);
  var email = str_(p.email, 120).toLowerCase();
  var isAdmin = !!p.pin && String(p.pin) === adminPin_();
  var lock = LockService.getScriptLock();
  try { lock.waitLock(10000); } catch (e) {}

  var gems = readTable_('Gems').map(function (g) {
    return {
      id: g.id, title: g.title, tagline: g.tagline, author: g.author, role: g.role,
      category: g.category, aiStage: Number(g.aiStage) || 3, official: bool_(g.official),
      link: g.link, prompt: g.prompt, usage: g.usage,
      tags: g.tags ? String(g.tags).split(',').filter(String) : [],
      likes: Number(g.likes) || 0, createdAt: g.createdAt, questions: g.questions || '',
      runs: Number(g.runs) || 0, demo: demo_(g.demo)
    };
  });

  var myLikes = {};
  readTable_('Likes').forEach(function (l) { if (String(l.device) === device) myLikes[l.gemId] = true; });

  var materials = readTable_('Materials').map(function (m) {
    return { id: m.id, room: m.room, title: m.title, type: m.type, author: m.author, url: m.url, note: m.note, createdAt: m.createdAt };
  });

  var comments = readTable_('Comments').map(function (c) {
    return { id: c.id, postId: c.postId, author: c.author, body: c.body, createdAt: c.createdAt };
  });

  /* ── 동아리 ──────────────────────────────────────────────────────────
     신청(ClubApps)에는 학교 계정 이메일과 기기 토큰을 함께 저장해
     로그인 전후 모두 본인 신청을 찾을 수 있게 합니다.
     동아리 글은 Posts에 grade='동아리:<동아리 id>', kind='notice'|'post'로 저장합니다. */
  var clubAppsAll = readTable_('ClubApps').map(function (a) {
    return {
      id: a.id, clubId: a.clubId, name: a.name, studentId: a.studentId, grade: a.grade,
      motivation: a.motivation, status: a.status === 'received' ? 'pending' : a.status,
      email: String(a.email || '').toLowerCase(), device: String(a.device || ''),
      createdAt: a.createdAt, decidedAt: a.decidedAt, memo: a.memo
    };
  });

  var myApps = clubAppsAll.filter(function (a) {
    return (email && a.email === email) || (device && a.device === device);
  }).map(function (a) {
    return { id: a.id, clubId: a.clubId, name: a.name, grade: a.grade, motivation: a.motivation, status: a.status,
      createdAt: a.createdAt, decidedAt: a.decidedAt, memo: a.memo };
  });

  var memberOf = {};
  myApps.forEach(function (a) { if (a.status === 'approved') memberOf[a.clubId] = true; });

  var clubs = readTable_('Clubs').map(function (c) {
    var list = clubAppsAll.filter(function (a) { return String(a.clubId) === String(c.id); });
    return {
      id: c.id, name: c.name, category: c.category, description: c.description,
      recruiting: bool_(c.recruiting), contact: c.contact,
      intro: c.intro || '', activity: c.activity || '', meet: c.meet || '',
      leaderName: c.leaderName || '', leaderEmail: String(c.leaderEmail || '').toLowerCase(),
      members: list.filter(function (a) { return a.status === 'approved'; }).length,
      pending: list.filter(function (a) { return a.status === 'pending'; }).length
    };
  });

  var leaderOf = {};
  clubs.forEach(function (c) { if (email && c.leaderEmail && c.leaderEmail === email) leaderOf[c.id] = true; });

  var posts = readTable_('Posts').map(function (p2) {
    return {
      id: p2.id, grade: p2.grade, kind: String(p2.kind || 'post'), author: p2.author, title: p2.title,
      body: p2.body, createdAt: p2.createdAt,
      comments: comments.filter(function (c) { return String(c.postId) === String(p2.id); })
    };
  }).filter(function (p2) {
    var g = String(p2.grade || '');
    if (g.indexOf('동아리:') !== 0) return true;
    var cid = g.slice(5);
    // 동아리 공지는 공개, 동아리 게시글은 승인된 동아리원·동아리장·관리자만 봅니다.
    if (p2.kind === 'notice') return true;
    return !!memberOf[cid] || !!leaderOf[cid] || isAdmin;
  });

  var clubs = readTable_('Clubs').map(function (c) {
    return { id: c.id, name: c.name, category: c.category, description: c.description, recruiting: bool_(c.recruiting), contact: c.contact };
  });

  var rooms = readTable_('Rooms').map(function (r) {
    return { id: r.id, no: r.no, name: r.name, floor: r.floor, capacity: Number(r.capacity) || 0, active: bool_(r.active), hours: r.hours, note: r.note };
  });

  var reservations = readTable_('Reservations').filter(function (r) { return r.status !== 'rejected'; }).map(function (r) {
    var row = { id: r.id, roomId: r.roomId, date: String(r.date).slice(0, 10), start: r.start, end: r.end, purpose: r.purpose, status: r.status, createdAt: r.createdAt };
    if (r.status === 'approved') { row.applicant = r.applicant; row.dept = r.dept; }
    if (isAdmin) { row.applicant = r.applicant; row.dept = r.dept; row.phone = r.phone; row.memo = r.memo; }
    return row;
  });

  var ideas = readTable_('Ideas').map(function (i) {
    return { id: i.id, title: i.title, body: i.body, author: i.author, createdAt: i.createdAt, votes: Number(i.votes) || 0 };
  });
  var myVotes = {};
  readTable_('IdeaVotes').forEach(function (v) { if (String(v.device) === device) myVotes[v.ideaId] = true; });

  var notices = readTable_('Notices').filter(function (n) {
    return String(n.title || '') !== '' || String(n.url || '') !== '';
  }).map(function (n) {
    return { id: n.id, kind: n.kind, title: n.title, body: n.body, url: n.url, source: n.source, updatedAt: n.updatedAt };
  });

  var out = {
    gems: gems, myLikes: myLikes, materials: materials, posts: posts, clubs: clubs,
    rooms: rooms, reservations: reservations, ideas: ideas, myVotes: myVotes,
    notices: notices, clubApps: [], myClubApps: myApps, admin: isAdmin,
    meta: { updatedAt: new Date().toISOString() }
  };
  /* 신청 목록은 관리자(전체)와 해당 동아리 동아리장만 받습니다. */
  var leaderIds = Object.keys(leaderOf);
  if (isAdmin) {
    out.clubApps = clubAppsAll.map(publicApp_);
  } else if (leaderIds.length) {
    out.clubApps = clubAppsAll.filter(function (a) { return leaderIds.indexOf(String(a.clubId)) >= 0; }).map(publicApp_);
  }
  lock.releaseLock();
  return out;
}

/* 신청 행에서 기기 토큰은 빼고 돌려줍니다. */
function publicApp_(a) {
  return { id: a.id, clubId: a.clubId, name: a.name, studentId: a.studentId, grade: a.grade,
    motivation: a.motivation, status: a.status, email: a.email, createdAt: a.createdAt,
    decidedAt: a.decidedAt, memo: a.memo };
}

/* ---------------- 쓰기 ---------------- */

/* Gem 실행수 집계 — 런처의 'Gemini Gem 바로 실행'을 누를 때 한 번 호출됩니다. */
function gemRun_(p) {
  var gemId = str_(p.gemId, 60);
  if (!gemId) throw new Error('Gem 정보가 없습니다');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var gem = readTable_('Gems').filter(function (g) { return String(g.id) === gemId; })[0];
    if (!gem) throw new Error('Gem을 찾을 수 없습니다');
    var runs = (Number(gem.runs) || 0) + 1;
    updateCell_('Gems', gemId, 'runs', runs);
    return { gemId: gemId, runs: runs };
  } finally { lock.releaseLock(); }
}

function like_(p) {
  var gemId = str_(p.gemId, 40);
  var device = str_(p.device, 60);
  if (!gemId || !device) throw new Error('좋아요 정보가 부족합니다');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var gems = readTable_('Gems');
    var gem = gems.filter(function (g) { return String(g.id) === gemId; })[0];
    if (!gem) throw new Error('Gem을 찾을 수 없습니다');
    var likes = readTable_('Likes');
    var existing = likes.filter(function (l) { return String(l.gemId) === gemId && String(l.device) === device; })[0];
    var count = Number(gem.likes) || 0;
    var liked;
    if (existing) {
      var r = findRow_('Likes', existing.id);
      if (r > 0) sheet_('Likes').deleteRow(r);
      count = Math.max(0, count - 1);
      liked = false;
    } else {
      appendRow_('Likes', { id: nextId_('like'), gemId: gemId, device: device, createdAt: new Date().toISOString() });
      count = count + 1;
      liked = true;
    }
    updateCell_('Gems', gemId, 'likes', count);
    return { liked: liked, likes: count };
  } finally { lock.releaseLock(); }
}

function gemCreate_(p) {
  var title = str_(p.title, 60);
  var prompt = str_(p.prompt, 6000);
  if (!title || !prompt) throw new Error('이름과 프롬프트는 필요합니다');
  var tags = Array.isArray(p.tags) ? p.tags.map(function (t) { return str_(t, 16); }).filter(String).slice(0, 4) : [];
  var obj = {
    id: nextId_('gem'), title: title, tagline: str_(p.tagline, 90),
    author: str_(p.author, 30) || '익명', role: str_(p.role, 12) || 'student',
    category: str_(p.category, 20) || '강의·학습', aiStage: num_(p.aiStage, 3),
    official: false, link: str_(p.link, 500), prompt: prompt, usage: str_(p.usage, 200),
    tags: tags.join(','), likes: 0, createdAt: new Date().toISOString()
  };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { appendRow_('Gems', obj); } finally { lock.releaseLock(); }
  return { gem: obj };
}

function materialCreate_(p) {
  var title = str_(p.title, 90);
  var room = str_(p.room, 30);
  if (!title || !room) throw new Error('교실과 제목은 필요합니다');
  var obj = {
    id: nextId_('mat'), room: room, title: title, type: str_(p.type, 20) || '참고자료',
    author: str_(p.author, 40) || '교실', url: str_(p.url, 500), note: str_(p.note, 1200),
    createdAt: new Date().toISOString()
  };
  appendRow_('Materials', obj);
  return { material: obj };
}

function postCreate_(p) {
  var title = str_(p.title, 90);
  var body = str_(p.body, 4000);
  if (!title || !body) throw new Error('제목과 내용은 필요합니다');
  var obj = {
    id: nextId_('p'), grade: str_(p.grade, 6) || '본3', author: str_(p.author, 30) || '익명',
    title: title, body: body, createdAt: new Date().toISOString()
  };
  appendRow_('Posts', obj);
  return { post: obj };
}

function commentCreate_(p) {
  var postId = str_(p.postId, 40);
  var body = str_(p.body, 1000);
  if (!postId || !body) throw new Error('댓글 내용이 필요합니다');
  var obj = { id: nextId_('c'), postId: postId, author: str_(p.author, 30) || '익명', body: body, createdAt: new Date().toISOString() };
  appendRow_('Comments', obj);
  return { comment: obj };
}

function clubApply_(p) {
  var name = str_(p.name, 30);
  var motivation = str_(p.motivation, 1000);
  var clubId = str_(p.clubId, 40);
  var email = str_(p.email, 120).toLowerCase();
  var device = str_(p.device, 60);
  if (!name || !motivation) throw new Error('이름과 지원 동기는 필요합니다');
  if (!clubId) throw new Error('동아리 정보가 없습니다');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var club = readTable_('Clubs').filter(function (c) { return String(c.id) === clubId; })[0];
    if (!club) throw new Error('동아리를 찾을 수 없습니다');
    if (!bool_(club.recruiting)) throw new Error('이번 학기 모집이 마감된 동아리입니다');
    var dup = readTable_('ClubApps').filter(function (a) {
      if (String(a.clubId) !== clubId) return false;
      if (String(a.status) === 'rejected') return false;
      if (email) return String(a.email || '').toLowerCase() === email;
      return !!device && String(a.device || '') === device;
    });
    if (dup.length) throw new Error('이미 신청한 동아리입니다. 승인 결과는 동아리 공간에서 확인할 수 있습니다');
    var obj = {
      id: nextId_('app'), clubId: clubId, name: name, studentId: str_(p.studentId, 20),
      grade: str_(p.grade, 6), motivation: motivation, status: 'pending',
      createdAt: new Date().toISOString(), email: email, device: device, decidedAt: '', memo: ''
    };
    appendRow_('ClubApps', obj);
    return { application: { id: obj.id, clubId: clubId, name: name, grade: obj.grade, motivation: motivation, status: 'pending', createdAt: obj.createdAt } };
  } finally { lock.releaseLock(); }
}

/* 동아리장(또는 관리자)이 가입 신청을 승인·반려합니다. */
function clubDecide_(p) {
  var id = str_(p.id, 40);
  var status = p.status === 'approved' || p.status === 'rejected' ? p.status : '';
  if (!id || !status) throw new Error('신청과 상태가 필요합니다');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var app = readTable_('ClubApps').filter(function (a) { return String(a.id) === id; })[0];
    if (!app) throw new Error('신청을 찾을 수 없습니다');
    var isAdmin = String(p.pin) === adminPin_();
    if (!isAdmin) {
      var email = str_(p.email, 120).toLowerCase();
      var club = readTable_('Clubs').filter(function (c) { return String(c.id) === String(app.clubId); })[0];
      if (!email || !club || String(club.leaderEmail || '').toLowerCase() !== email) {
        throw new Error('동아리장 또는 관리자만 승인·반려할 수 있습니다');
      }
    }
    updateCell_('ClubApps', id, 'status', status);
    updateCell_('ClubApps', id, 'decidedAt', new Date().toISOString());
    if (p.memo) updateCell_('ClubApps', id, 'memo', str_(p.memo, 200));
    return { id: id, status: status };
  } finally { lock.releaseLock(); }
}

/* 동아리 공지·게시글. 공지는 동아리장·관리자, 글은 승인된 동아리원이 쓸 수 있습니다. */
function clubPostCreate_(p) {
  var clubId = str_(p.clubId, 40);
  var kind = p.kind === 'notice' ? 'notice' : 'post';
  var title = str_(p.title, 90);
  var body = str_(p.body, 4000);
  var email = str_(p.email, 120).toLowerCase();
  var device = str_(p.device, 60);
  if (!clubId || !title || !body) throw new Error('제목과 내용이 필요합니다');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var club = readTable_('Clubs').filter(function (c) { return String(c.id) === clubId; })[0];
    if (!club) throw new Error('동아리를 찾을 수 없습니다');
    var isAdmin = String(p.pin) === adminPin_();
    var isLeader = !!email && String(club.leaderEmail || '').toLowerCase() === email;
    var isMember = readTable_('ClubApps').filter(function (a) {
      if (String(a.clubId) !== clubId || String(a.status) !== 'approved') return false;
      return (email && String(a.email || '').toLowerCase() === email) || (!email && device && String(a.device || '') === device);
    }).length > 0;
    if (kind === 'notice' && !(isAdmin || isLeader)) throw new Error('공지는 동아리장만 쓸 수 있습니다');
    if (kind === 'post' && !(isMember || isAdmin || isLeader)) throw new Error('승인된 동아리원만 글을 쓸 수 있습니다');
    var obj = {
      id: nextId_('cp'), grade: '동아리:' + clubId, kind: kind,
      author: str_(p.author, 30) || '동아리원', title: title, body: body, createdAt: new Date().toISOString()
    };
    appendRow_('Posts', obj);
    return { post: obj };
  } finally { lock.releaseLock(); }
}

function ideaCreate_(p) {
  var title = str_(p.title, 80);
  var body = str_(p.body, 2000);
  if (!title) throw new Error('제목이 필요합니다');
  var obj = { id: nextId_('idea'), title: title, body: body, author: str_(p.author, 30) || '익명', createdAt: new Date().toISOString(), votes: 0 };
  appendRow_('Ideas', obj);
  return { idea: obj };
}

function ideaVote_(p) {
  var ideaId = str_(p.ideaId, 40);
  var device = str_(p.device, 60);
  if (!ideaId || !device) throw new Error('투표 정보가 부족합니다');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var idea = readTable_('Ideas').filter(function (i) { return String(i.id) === ideaId; })[0];
    if (!idea) throw new Error('제안을 찾을 수 없습니다');
    var votes = readTable_('IdeaVotes');
    var existing = votes.filter(function (v) { return String(v.ideaId) === ideaId && String(v.device) === device; })[0];
    var count = Number(idea.votes) || 0;
    var voted;
    if (existing) {
      var r = findRow_('IdeaVotes', existing.id);
      if (r > 0) sheet_('IdeaVotes').deleteRow(r);
      count = Math.max(0, count - 1);
      voted = false;
    } else {
      appendRow_('IdeaVotes', { id: nextId_('v'), ideaId: ideaId, device: device, createdAt: new Date().toISOString() });
      count = count + 1;
      voted = true;
    }
    updateCell_('Ideas', ideaId, 'votes', count);
    return { voted: voted, votes: count };
  } finally { lock.releaseLock(); }
}

function reserveCreate_(p) {
  var name = str_(p.name, 30);
  var purpose = str_(p.purpose, 80);
  if (!name || !purpose) throw new Error('신청자와 사용 목적은 필요합니다');
  var roomId = str_(p.roomId, 40);
  var date = str_(p.date, 10);
  var start = str_(p.start, 5);
  var end = str_(p.end, 5);
  if (!roomId || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) {
    throw new Error('예약 정보가 올바르지 않습니다');
  }
  if (start >= end) throw new Error('종료 시간이 시작보다 빠릅니다');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var rooms = readTable_('Rooms');
    var room = rooms.filter(function (r) { return String(r.id) === roomId; })[0];
    if (!room) throw new Error('호실을 찾을 수 없습니다');
    if (!bool_(room.active)) throw new Error('예약할 수 없는 호실입니다');
    var clash = readTable_('Reservations').filter(function (r) {
      if (String(r.roomId) !== roomId) return false;
      if (r.status === 'rejected') return false;
      if (String(r.date).slice(0, 10) !== date) return false;
      return String(r.start) < end && start < String(r.end);
    });
    if (clash.length) throw new Error('이미 신청된 시간과 겹칩니다. 다른 시간을 선택해 주세요');
    var obj = {
      id: nextId_('res'), roomId: roomId, date: date, start: start, end: end, purpose: purpose,
      applicant: name, dept: str_(p.dept, 40), phone: str_(p.phone, 20), status: 'pending',
      createdAt: new Date().toISOString(), memo: ''
    };
    appendRow_('Reservations', obj);
    return { reservation: { id: obj.id, roomId: roomId, date: date, start: start, end: end, purpose: purpose, status: 'pending' } };
  } finally { lock.releaseLock(); }
}

/* ---------------- 조교 ---------------- */

function adminLogin_(p) {
  if (String(p.pin) === adminPin_()) return { ok: true, data: { ok: true } };
  return { ok: false, error: 'PIN이 맞지 않습니다' };
}

function adminDecide_(p) {
  if (String(p.pin) !== adminPin_()) throw new Error('조교 PIN이 맞지 않습니다');
  var id = str_(p.id, 40);
  var status = p.status === 'approved' || p.status === 'rejected' ? p.status : '';
  if (!id || !status) throw new Error('예약과 상태가 필요합니다');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (!updateCell_('Reservations', id, 'status', status)) throw new Error('예약을 찾을 수 없습니다');
    updateCell_('Reservations', id, 'memo', str_(p.memo, 200));
    return { id: id, status: status };
  } finally { lock.releaseLock(); }
}

function adminRoomSave_(p) {
  if (String(p.pin) !== adminPin_()) throw new Error('조교 PIN이 맞지 않습니다');
  var r = p.room || {};
  var no = str_(r.no, 10);
  var name = str_(r.name, 40);
  if (!no || !name) throw new Error('호실 번호와 이름이 필요합니다');
  var obj = {
    no: no, name: name, floor: str_(r.floor, 10), capacity: num_(r.capacity, 0),
    active: !!r.active, hours: str_(r.hours, 30), note: str_(r.note, 200)
  };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (r.id && findRow_('Rooms', r.id) > 0) {
      ['no', 'name', 'floor', 'capacity', 'active', 'hours', 'note'].forEach(function (k) {
        updateCell_('Rooms', r.id, k, obj[k]);
      });
      obj.id = r.id;
    } else {
      obj.id = nextId_('room');
      appendRow_('Rooms', obj);
    }
    return { room: obj };
  } finally { lock.releaseLock(); }
}

/* ---------------- 최초 설정 ---------------- */

function setup() {
  Object.keys(TABS).forEach(function (name) {
    var sh = ss_().getSheetByName(name);
    if (!sh) {
      sh = ss_().insertSheet(name);
      sh.appendRow(TABS[name]);
      sh.setFrozenRows(1);
    }
  });
  HEAD_CACHE_ = null;
  Object.keys(TABS).forEach(function (name) { header_(name); });
  var def = ss_().getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0) ss_().deleteSheet(def);
  if (!props_().getProperty('ADMIN_PIN')) props_().setProperty('ADMIN_PIN', '3305');
  return 'setup done';
}
