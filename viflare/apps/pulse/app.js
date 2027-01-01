const PULSE_ICONS = {
  reply: 'M4 5h16v11H10l-5 4v-4H4z',
  like: 'M12 20s-8-4.6-8-10.4A4.6 4.6 0 0112 6.5a4.6 4.6 0 018 3.1C20 15.4 12 20 12 20z',
  flag: 'M5 21V4M5 4h13l-3 4 3 4H5',
  bin: 'M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13',
  home: 'M4 11l8-7 8 7M6 10v10h12V10',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4',
  me: 'M12 12a4 4 0 100-8 4 4 0 000 8zM5 20c0-4 3-6 7-6s7 2 7 6',
  write: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  back: 'M15 5l-7 7 7 7',
  repost: 'M17 3l4 4-4 4M3 11V9a2 2 0 012-2h16M7 21l-4-4 4-4M21 13v2a2 2 0 01-2 2H3',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  photo: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01',
};
const PULSE_COLOURS = ['#35cdb9', '#ffb14a', '#c58bff', '#7ea2ff', '#ff7eb6', '#9bd65c'];
const PULSE_CSS = `
.pl-still{display:flex;flex-direction:column;align-items:center;gap:8px;padding:70px 14px 0;text-align:center}
.pl-beat{align-self:stretch;height:70px;color:var(--hot-ink,var(--hot))}.pl-beat svg{display:block;width:100%;height:100%}
.pl-still b{margin-top:8px;font:600 24px Bricolage,system-ui,sans-serif}.pl-still p{margin:0}
#app:has(.pl){padding:0;overflow:hidden}#app > div.pl{flex:1 1 0;min-height:0;gap:0}
.pl-scroll{flex:1 1 0;min-height:0;overflow:auto;display:flex;flex-direction:column;padding:14px 20px}.pl-scroll > *{flex:none}.pl :where(button:not(.go)){font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
.pl h1{display:flex;align-items:center;gap:8px;margin:0 0 6px;font-size:32px}
.pl-post{display:flex;gap:12px;padding:13px 0;border-bottom:1px solid var(--line)}.pl-reply{margin-left:26px}
.pl .pl-av{width:42px;height:42px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-weight:700;color:#101225}
.pl-main{flex:1;min-width:0;font-size:14px;line-height:1.35}.pl-who{font-weight:700}.pl-who i{font-style:normal;font-weight:400;color:var(--soft)}
.pl-tag{color:var(--hot-ink,var(--hot))}.pl-acts{display:flex;gap:30px;margin-top:9px;color:var(--soft);font-size:13px}
.pl .pl-acts button{display:flex;align-items:center;gap:5px;min-height:24px}.pl .pl-acts .pl-liked{color:#ff5d8f}.pl-liked svg{fill:currentColor}
.pl-foot{position:relative;flex:none}
.pl-nav{display:flex;justify-content:space-around;padding:10px 0;border-top:1px solid var(--line);font-size:11px;color:var(--soft)}
.pl .pl-nav button{display:flex;flex-direction:column;align-items:center;gap:2px;position:relative;min-width:60px}.pl .pl-nav .pl-on{color:var(--hot-ink,var(--hot))}
.pl-count{position:absolute;top:-4px;right:8px;min-width:17px;border-radius:9px;background:var(--hot);color:#1d0c05;font-weight:700}
.pl .pl-fab{position:absolute;right:16px;bottom:100%;margin-bottom:14px;width:56px;height:56px;border-radius:50%;background:var(--hot);color:#1d0c05;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px #0008}
.pl-banner{height:84px;border-radius:18px}.pl .pl-big{width:74px;height:74px;font-size:28px;margin:-37px 0 0 12px;border:4px solid var(--ground)}
.pl .pl-pill{align-self:flex-end;margin-top:-34px;border:1px solid var(--line);border-radius:99px;padding:7px 18px;font-weight:700;font-size:13px}
.pl .pl-acts .pl-reposted{color:#9bd65c}.pl-by{display:flex;align-items:center;gap:6px;margin:10px 0 -6px 30px;color:var(--soft);font-size:12px;font-weight:700}
.pl-tabs{display:flex;border-bottom:1px solid var(--line)}.pl .pl-tabs button{flex:1;padding:9px 0;font-size:14px;font-weight:600;color:var(--soft)}.pl .pl-tabs .pl-on{color:var(--ink);box-shadow:inset 0 -3px 0 var(--hot)}
.pl .pl-tag{cursor:pointer}.pl-trend{display:block;width:100%;padding:13px 0;border-bottom:1px solid var(--line);text-align:left}.pl .pl-trend b{display:block;font-size:16px}.pl-trend p{margin:2px 0 0;font-size:13px}
.pl .pl-pill.pl-on{background:var(--ink);color:var(--ground)}.pl-counts b{color:var(--ink)}
.pl-counts{color:var(--soft);font-size:13px;margin:6px 0}.pl-about{font-size:14px;line-height:1.35;margin-top:8px}.pl-about p{margin:0 0 6px}.pl .go{margin-top:6px}
.pl-pic{display:block;width:100%;height:220px;object-fit:cover;margin-top:8px;border-radius:14px;background:var(--card);cursor:pointer}
.pl-pic.pl-whole{height:auto;cursor:default}
.pl-attached{display:flex;align-items:flex-end;gap:10px;margin-bottom:8px}.pl-attached img{width:96px;height:150px;object-fit:cover;border-radius:12px}
.pl .pl-add{display:flex;align-items:center;gap:8px;padding:8px 0;color:var(--hot-ink,var(--hot));font-weight:600;font-size:14px}
.pl textarea{box-sizing:border-box;width:100%;height:150px;resize:none;margin-bottom:8px}
.pl-swatches{display:flex;gap:10px;margin:4px 0 12px}.pl .pl-swatches button{width:36px;height:36px;border-radius:50%;border:3px solid transparent}
.pl .pl-swatches .pl-on{border-color:var(--ink)}
.pl .pl-alert{width:calc(100% + 40px);box-sizing:border-box;margin:0 -20px;padding:13px 20px;border-bottom:1px solid var(--line);text-align:left}
.pl .pl-alert.pl-new{position:relative;background:var(--card)}.pl-new::after{content:"";position:absolute;top:17px;right:20px;width:8px;height:8px;border-radius:50%;background:var(--hot)}
.pl-did{display:flex;align-items:center;gap:5px;margin:2px 0 3px;color:var(--hot-ink,var(--hot));font-size:12px;font-weight:700}
.pl-did.pl-liked{color:#ff5d8f}.pl-did.pl-reposted{color:#9bd65c}.pl-did.pl-followed{color:#c58bff}
.pl-quote{margin-top:8px;padding:9px 12px;border:1px solid var(--line);border-radius:12px;color:var(--soft);font-size:13px}
.pl-quote span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pl-alert p{margin:0;font-size:14px}
`;

const pulseAgo = (s) => (s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`);

// Where the player was, so closing the app and coming back keeps their place.
const pulse = { view: 'home', at: null, who: null, draft: '', photo: null, editing: null };
const PULSE_PHOTOS = new Map(); // post id -> picture, once fetched

viflare.app('pulse', (root, phone) => {
  const { el } = phone;
  let data = null;

  const box = (cls, ...children) => {
    const node = el('div');
    node.className = cls;
    node.append(...children.filter(Boolean));
    return node;
  };
  // Only our own constants ever go through innerHTML; what players type is always text.
  const icon = (name, size = 17) => {
    const s = el('span');
    s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block"><path d="${PULSE_ICONS[name]}"/></svg>`;
    return s;
  };
  const button = (label, cls, onclick, ...children) => {
    const b = el('button', undefined, onclick);
    b.className = cls;
    b.setAttribute('aria-label', label);
    b.append(...children);
    return b;
  };
  const extra = () => ({ view: pulse.view, at: pulse.at, who: pulse.who });
  const ask = (action, more) => phone.call(action, { ...extra(), ...more });
  const go = (view, more) => {
    Object.assign(pulse, { view, at: null, who: null, draft: '', photo: null, editing: null }, more);
    ask('list');
  };

  const face = (p, cls = '') => {
    const a = button(`${p.name}'s profile`, `pl-av ${cls}`, (e) => { e.stopPropagation(); go('profile', { who: p.handle }); }, (p.name || '?')[0].toUpperCase());
    a.style.background = PULSE_COLOURS[(p.colour || 1) - 1];
    return a;
  };
  const words = (text) => {
    const line = el('div');
    for (const part of text.split(/(#\w+)/)) {
      const piece = el('span', part);
      if (/^#\w+$/.test(part)) {
        piece.className = 'pl-tag';
        piece.addEventListener('click', (e) => { e.stopPropagation(); go('tag', { who: part.slice(1).toLowerCase() }); });
      }
      line.append(piece);
    }
    return line;
  };
  const who = (p) => {
    const line = box('pl-who', el('span', `${p.name} `));
    line.append(el('i', `@${p.handle} · ${pulseAgo(p.age)}${p.edited ? ' · edited' : ''}`));
    return line;
  };
  const post = (p, cls = '') => {
    const open = () => go('post', { at: p.id });
    const act = (label, name, count, onclick) => button(label, '', onclick, icon(name), ...(count === undefined ? [] : [el('span', String(count))]));
    const like = act(p.liked ? 'Unlike' : 'Like', 'like', p.likes, () => ask('like', { id: p.id }));
    if (p.liked) like.className = 'pl-liked';
    const again = !cls && !p.mine && act(p.reposted ? 'Undo repost' : 'Repost', 'repost', p.reposts, () => ask('repost', { id: p.id }));
    if (again && p.reposted) again.className = 'pl-reposted';
    const bin = (p.mine || data.staff) && act(p.mine ? 'Delete your post' : 'Delete this post', 'bin', undefined, () => {
      if (!bin.dataset.sure) { bin.dataset.sure = '1'; bin.append(el('span', 'Sure?')); return; }
      ask('remove', { id: p.id });
    });
    const acts = box('pl-acts', !cls && act('Replies', 'reply', p.replies, open), again, like,
      !p.mine && act('Report this post', 'flag', p.reports, () => ask('report', { id: p.id })),
      p.mine && act('Edit your post', 'write', undefined, () => { pulse.editing = { id: p.id, text: p.text }; draw(); }),
      bin);
    const text = words(p.text);
    if (!cls && pulse.view !== 'post') text.addEventListener('click', open);
    let pic = null;
    if (p.photo) {
      pic = el('img');
      // Cropped in lists; the post's own screen shows all of it.
      pic.className = pulse.view === 'post' ? 'pl-pic pl-whole' : 'pl-pic';
      pic.alt = `Photo from ${p.name}`;
      pic.dataset.post = String(p.id);
      if (!PULSE_PHOTOS.has(p.id)) {
        PULSE_PHOTOS.set(p.id, ''); // asked for once
        phone.call('photo', { id: p.id });
      } else if (PULSE_PHOTOS.get(p.id)) pic.src = PULSE_PHOTOS.get(p.id);
      pic.addEventListener('click', open);
    }
    const row = box(`pl-post ${cls}`, face(p), box('pl-main', who(p), p.text && text, pic, acts));
    return p.by ? box('', box('pl-by', icon('repost', 13), el('span', `${p.by} reposted`)), row) : row;
  };
  const ALERT_KINDS = {
    like: ['like', 'pl-liked', 'liked your post'],
    reply: ['reply', '', 'replied to you'],
    repost: ['repost', 'pl-reposted', 'reposted your post'],
    follow: ['me', 'pl-followed', 'followed you'],
  };
  const alertCard = (a) => {
    const [name, cls, said] = ALERT_KINDS[a.kind] || ALERT_KINDS.reply;
    const avatar = box('pl-av', el('span', (a.name || '?')[0].toUpperCase()));
    avatar.style.background = PULSE_COLOURS[(a.colour || 1) - 1];
    // Laid out like a post in the feed: who and when, then what they did, then the words.
    const line = box('pl-who', el('span', `${a.name} `), el('i', `@${a.handle} · ${pulseAgo(a.age)}`));
    const did = box(`pl-did ${cls}`, icon(name, 13), el('span', said));
    // A reply shows its words and quotes what it answers; a like or repost just quotes the post.
    const quoted = a.kind === 'like' || a.kind === 'repost' ? a.text : a.quote;
    const main = box('pl-main', line, did, a.kind === 'reply' && words(a.text), a.kind === 'follow' && a.text && empty(a.text), quoted && box('pl-quote', el('span', quoted)));
    const open = () => (a.kind === 'follow' ? go('profile', { who: a.handle }) : go('post', { at: a.post }));
    return button('Open alert', `pl-post pl-alert ${a.new ? 'pl-new' : ''}`, open, avatar, main);
  };
  const tabs = () => box('pl-tabs', ...[['home', 'For you'], ['following', 'Following']].map(([view, label]) =>
    button(label, pulse.view === view ? 'pl-on' : '', () => go(view), label)));
  const empty = (text) => { const p = el('p', text); p.className = 'soft'; return p; };
  // A screen with nothing on it: one beat on a heart monitor.
  const quiet = (title, text) => {
    const beat = el('div'); beat.className = 'pl-beat';
    beat.innerHTML = '<svg viewBox="0 0 300 70" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M0 40H118l9-14 12 38 13-58 11 44 8-10H300"/></svg>';
    return box('pl-still', beat, el('b', title), empty(text));
  };
  const heading = (text, back) => {
    const h = el('h1');
    if (back) h.append(button('Back', '', back, icon('back', 26)));
    h.append(text);
    return h;
  };
  const foot = () => {
    // Someone else's profile is not "Me".
    const lit = pulse.view === 'following' || pulse.view === 'post' ? 'home' : pulse.view === 'tag' ? 'trending'
      : pulse.view === 'profile' && !data.profile?.mine ? null : pulse.view;
    const tab = (view, name, label) => {
      const b = button(label, lit === view ? 'pl-on' : '', () => go(view), icon(name, 22), label);
      if (view === 'alerts' && data.unread) b.append(box('pl-count', String(data.unread)));
      return b;
    };
    const nav = box('pl-nav', tab('home', 'home', 'Home'), tab('trending', 'trend', 'Trending'), tab('alerts', 'bell', 'Alerts'), tab('profile', 'me', 'Me'));
    const fab = (pulse.view === 'home' || pulse.view === 'following') && button('New post', 'pl-fab', () => { pulse.view = 'compose'; draw(); }, icon('write', 26));
    return box('pl-foot', fab, nav);
  };
  const field = (value, placeholder, max, big) => {
    const f = el(big ? 'textarea' : 'input');
    Object.assign(f, { value, placeholder, maxLength: max });
    return f;
  };
  const primary = (label, onclick) => { const b = el('button', label, onclick); b.className = 'go'; return b; };

  const form = () => {
    const me = data.me || { name: '', handle: '', bio: '', colour: 1 };
    const name = field(me.name, 'Your name', 20);
    const handle = field(me.handle, 'Handle, like ash_r', 16);
    const bio = field(me.bio, 'A line about you (optional)', 100);
    let colour = me.colour || 1;
    const swatches = box('pl-swatches', ...PULSE_COLOURS.map((c, i) => {
      const b = button(`Colour ${i + 1}`, i + 1 === colour ? 'pl-on' : '', () => {
        colour = i + 1;
        swatches.querySelectorAll('button').forEach((x, n) => x.classList.toggle('pl-on', n === i));
      });
      b.style.background = c;
      return b;
    }));
    const save = primary(data.me ? 'Save' : 'Join Pulse', () => ask('profile', { name: name.value, handle: handle.value, bio: bio.value, colour }));
    return [heading(data.me ? 'Edit profile' : 'Join Pulse', data.me && (() => go('profile'))), name, handle, bio, swatches, save];
  };

  // An edit sits over whichever screen it was opened from, and goes back to it.
  const rewrite = () => {
    const text = field(pulse.editing.text, "What's happening?", 240, true);
    text.addEventListener('input', () => { pulse.editing.text = text.value; });
    return [heading('Edit post', () => { pulse.editing = null; draw(); }), text,
      primary('Save', () => ask('edit', { id: pulse.editing.id, text: text.value }))];
  };

  const screens = {
    home: () => [heading('Pulse'), tabs(), ...data.posts.map((p) => post(p)), !data.posts.length && quiet('No pulse yet', 'Say something and get the city talking.'), foot()],
    following: () => [heading('Pulse'), tabs(), ...data.posts.map((p) => post(p)), !data.posts.length && quiet('Nobody followed yet', 'Follow people and their posts show up here.'), foot()],
    trending: () => [heading('Trending'), ...data.tags.map((t) => button(`#${t.tag}`, 'pl-trend', () => go('tag', { who: t.tag }),
      el('b', `#${t.tag}`), empty(`${t.people} ${t.people === 1 ? 'person' : 'people'} today`))), !data.tags.length && quiet('Nothing trending', 'Put a # in a post to start one.'), foot()],
    tag: () => [heading(`#${pulse.who}`, () => go('trending')), ...data.posts.map((p) => post(p)), !data.posts.length && empty('Nothing with that tag.'), foot()],
    compose: () => {
      const text = field(pulse.draft, "What's happening?", 240, true);
      text.addEventListener('input', () => { pulse.draft = text.value; });
      let attached = null;
      if (pulse.photo) {
        const img = el('img');
        img.src = pulse.photo.thumb;
        img.alt = 'Your photo';
        attached = box('pl-attached', img, button('Remove photo', '', () => { pulse.photo = null; draw(); }, icon('bin', 18)));
      }
      const add = button(pulse.photo ? 'Change photo' : 'Add photo', 'pl-add', async () => {
        const chosen = await phone.pickPhoto();
        if (chosen) { pulse.photo = chosen; draw(); }
      }, icon('photo', 20), pulse.photo ? 'Change photo' : 'Add photo');
      return [heading('New post', () => go('home')), text, attached, phone.pickPhoto && add,
        primary('Post', () => phone.call('post', { view: 'compose', text: text.value, photo: pulse.photo?.id }))];
    },
    post: () => {
      if (!data.post) return [heading('Post', () => go('home')), empty('That post is gone.'), foot()];
      const text = field(pulse.draft, 'Write a reply…', 240);
      text.addEventListener('input', () => { pulse.draft = text.value; });
      return [heading('Post', () => go('home')), post(data.post), ...data.replies.map((p) => post(p, 'pl-reply')), el('p'), text,
        primary('Reply', () => ask('post', { to: data.post.id, text: text.value })), foot()];
    },
    alerts: () => [heading('Alerts'), ...data.alerts.map(alertCard), !data.alerts.length && quiet('All quiet', 'Likes and replies show up here.'), foot()],
    profile: () => {
      const p = data.profile;
      if (!p) return [heading('Profile', () => go('home')), empty('Nobody by that name.'), foot()];
      const banner = box('pl-banner');
      banner.style.background = `linear-gradient(135deg, ${PULSE_COLOURS[(p.colour || 1) - 1]}, #2a2d47)`;
      const big = face(p, 'pl-big');
      const action = p.mine ? button('Edit profile', 'pl-pill', () => { pulse.view = 'edit'; draw(); }, 'Edit')
        : button(p.following ? 'Unfollow' : 'Follow', `pl-pill ${p.following ? '' : 'pl-on'}`, () => ask('follow', { who: p.handle }), p.following ? 'Following' : 'Follow');
      const counts = box('pl-counts', el('b', String(p.count)), el('span', p.count === 1 ? ' post   ' : ' posts   '), el('b', String(p.followers)), el('span', p.followers === 1 ? ' follower   ' : ' followers   '), el('b', String(p.follows)), el('span', ' following'));
      counts.style.whiteSpace = 'pre-wrap';
      return [banner, big, action,
        box('pl-about', box('pl-who', el('span', p.name)), empty(`@${p.handle}`), words(p.bio || ''), counts),
        ...data.posts.map((x) => post(x)), foot()];
    },
  };

  function draw() {
    const style = el('style', PULSE_CSS);
    // Nothing but the profile form until the player has one.
    const view = !data.me ? 'join' : pulse.editing ? 'editpost' : pulse.view;
    const parts = (view === 'join' || view === 'edit' ? form() : view === 'editpost' ? rewrite() : screens[view]()).filter(Boolean);
    // The tab bar stays put; only what is above it scrolls. A redraw of the same screen keeps the player's place.
    const old = root.querySelector('.pl-scroll');
    const kept = old && old.dataset.view === view ? old.scrollTop : 0;
    const bar = parts.find((p) => p.classList.contains('pl-foot'));
    const scroll = box('pl-scroll', ...parts.filter((p) => p !== bar));
    scroll.dataset.view = view;
    root.className = 'pl';
    root.replaceChildren(style, scroll, ...(bar ? [bar] : []));
    scroll.scrollTop = kept;
  }

  phone.on('list', (d) => {
    if (d.note) phone.notice(d.note);
    // The profile form and the compose box are not redrawn under the player's fingers when something is refused.
    const typing = data && !d.sent && (!data.me || pulse.view === 'edit' || pulse.view === 'compose' || pulse.editing);
    for (const key of ['posts', 'replies', 'alerts', 'tags']) if (!Array.isArray(d[key])) d[key] = [];
    data = d;
    if (typing) return;
    if (d.sent) {
      pulse.editing = null;
      pulse.draft = '';
      pulse.photo = null;
      if (pulse.view === 'compose') return go('home');
      if (pulse.view === 'edit') return go('profile');
    }
    draw();
  });
  phone.on('photo', (p) => {
    if (!p.data) return;
    PULSE_PHOTOS.set(p.id, p.data);
    // A Map keeps the order things went in, so the first is the oldest.
    if (PULSE_PHOTOS.size > 30) PULSE_PHOTOS.delete(PULSE_PHOTOS.keys().next().value);
    for (const img of root.querySelectorAll(`img[data-post="${p.id}"]`)) img.src = p.data;
  });
  // 'compose' and 'edit' exist only on the phone; the server is asked for the screen behind them.
  pulse.editing = null;
  if (pulse.view === 'compose') pulse.view = 'home';
  if (pulse.view === 'edit') pulse.view = 'profile';
  ask('list');
});
