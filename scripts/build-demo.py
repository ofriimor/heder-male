#!/usr/bin/env python3
"""Local QA only: turns the Excel export into private/demo.json in the app's World shape."""
import json, re, sys, uuid, importlib.util
spec = importlib.util.spec_from_file_location('seed', 'scripts/build-seed.py'); seed = importlib.util.module_from_spec(spec); spec.loader.exec_module(seed)
import openpyxl
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
DAYS = seed.DAYS; COLS = seed.DAY_COLS
U = lambda: str(uuid.uuid4())
lessons_raw = []
for r in wb['כל השיעורים'].iter_rows(min_row=2, values_only=True):
    day, hour, cls, teacher, co, subject, replaces, from_room, only, status, note, check = (list(r) + [None]*12)[:12]
    if day is None or (subject and 'ישיבת צוות' in str(subject)): continue
    st = 'released' if status and 'משוחרר' in status else 'attention' if status and 'אין מענה' in status else 'active'
    if st != 'active' and not subject: subject = 'משוחררים' if st == 'released' else 'אין מענה'
    nc = bool(check) or bool(note and re.search('לבדוק|לבדיקה', str(note))) or st == 'attention'
    lessons_raw.append(dict(day=DAYS[day.strip()], hour=int(hour), cls=cls, teacher=teacher, co=co, subject=subject or 'מל"א', replaces=None if replaces in (None,'-') else replaces, from_room=from_room, only=only, status=st, note=note, needs_check=nc))
names = sorted({x for l in lessons_raw for x in (l['teacher'], l['co']) if x and x != 'כל הצוות'})
staff = [dict(id=U(), name=n, role_title=None, phone=None, subjects=None, is_lead=False, sort=i, active=True) for i, n in enumerate(names)]
sid = {s['name']: s['id'] for s in staff}
students, seen = [], set()
sched = {}
for r in wb['מערכת תלמידים'].iter_rows(min_row=2, values_only=True):
    if not r[0] or (r[0], r[1]) in seen: continue
    seen.add((r[0], r[1]))
    s = dict(id=U(), name=r[0], **{'class': r[1]}, status='active', schedule_type='regular', schedule_note=None, personal_goal=None, note=None, questionnaire_done=False)
    students.append(s)
    ent = []
    for i, d in enumerate(COLS):
        for line in str(r[2+i] or '').split('\n'):
            m = re.match(r'שעה\s*(\d+):\s*(.+)', line.strip())
            if m: ent.append((DAYS[d], int(m.group(1)), m.group(2)))
    sched[s['id']] = (s, ent)
lessons = []
for l in lessons_raw:
    lessons.append(dict(id=U(), day=l['day'], hour=l['hour'], **{'class': l['cls']}, subject=l['subject'], teacher_id=sid.get(l['teacher']), co_teacher_id=sid.get(l['co']) if l['co'] else None,
                        replaces=l['replaces'], room='חדר מל"א', status=l['status'], note=l['note'], from_room=l['from_room'], needs_check=l['needs_check'],
                        teacher=l['teacher'] if l['teacher'] in sid else None, co_teacher=l['co'], student_ids=[], _only=l['only']))
cls_of = lambda c: set(re.findall(r'[א-ת]\d+', c or ''))
for s, ent in sched.values():
    for d, h, text in ent:
        subj = re.split(r'\s*\(', text)[0].strip()
        c = [l for l in lessons if l['day']==d and l['hour']==h and l['status']=='active' and (s['class'] in cls_of(l['class']) or not l['class']) and (not l['_only'] or s['name'] in str(l['_only']))]
        ex = [l for l in c if l['subject'].split(' (')[0]==subj] or c
        if ex and s['id'] not in ex[0]['student_ids']: ex[0]['student_ids'].append(s['id'])
for l in lessons: l.pop('_only')
tt = []
for ws in wb.worksheets:
    if not ws.title.startswith('מערכת ') or ws.title in ('מערכת שבועית כללית','מערכת מורים','מערכת תלמידים'): continue
    c = ws.title.replace('מערכת ','').strip()
    if ' ' in c: continue
    for r in ws.iter_rows(min_row=3, values_only=True):
        if not isinstance(r[0], (int,float)): continue
        for i, d in enumerate(COLS):
            parts = [p.strip() for p in str(r[2+i] or '').split('\n') if p.strip() and not p.strip().startswith('מל"א')]
            if not parts: continue
            subs, tch = [], []
            for p in parts:
                m = re.match(r'(.+?)\s*\((.+)\)\s*$', p); subs.append(m.group(1) if m else p)
                if m: tch.append(m.group(2))
            tt.append(dict(id=U(), **{'class': c}, day=DAYS[d], hour=int(r[0]), subject=' / '.join(subs), teacher=' · '.join(tch) or None, room=None))
json.dump(dict(staff=staff, students=students, lessons=lessons, timetable=tt, slotOff=[]), open('private/demo.json','w'), ensure_ascii=False)
print(len(staff), len(students), len(lessons), len(tt))
