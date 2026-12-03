import re, os, base64, posixpath, sys

ROOT = os.getcwd()
MODULES = [
    'js/config.js', 'js/seed.js', 'js/ui.js', 'js/cards.js', 'js/store.js',
    'js/views/home.js', 'js/views/gems.js', 'js/views/campus.js', 'js/views/rooms.js',
    'js/views/ideas.js', 'js/views/guide.js', 'js/views/me.js', 'js/app.js',
]

def modname(path):
    p = path.replace('js/', '').replace('.js', '')
    return p.replace('/', '_')

def resolve(importer, spec):
    base = posixpath.dirname(importer)
    return posixpath.normpath(posixpath.join(base, spec))

import_re = re.compile(r"^import\s+(?:\*\s+as\s+(\w+)|\{([^}]*)\})\s+from\s+'([^']+)';\s*$", re.M)

parts = []
for path in MODULES:
    src = open(path).read()
    exports = re.findall(r"export\s+(?:async\s+)?function\s+([\w$]+)", src) + re.findall(r"export\s+const\s+([\w$]+)", src)

    prelude = []
    def sub(m):
        star, names, spec = m.group(1), m.group(2), m.group(3)
        target = modname(resolve(path, spec))
        if star:
            return f"const {star} = __mods['{target}'];"
        names = ', '.join(n.strip() for n in names.split(',') if n.strip())
        return f"const {{{names}}} = __mods['{target}'];"
    body = import_re.sub(sub, src)
    body = body.replace('export ', '')
    ret = ', '.join(exports)
    parts.append(f"__mods['{modname(path)}'] = (function(){{\n{body}\nreturn {{{ret}}};\n}})();")

js_bundle = "const __mods = {};\n" + "\n".join(parts)

# CSS with inlined fonts
css = open('css/app.css').read()
for w in ['Regular', 'Medium', 'SemiBold', 'Bold']:
    p = f'assets/fonts/Pretendard-{w}.woff2'
    b64 = base64.b64encode(open(p, 'rb').read()).decode()
    css = css.replace(f'../assets/fonts/Pretendard-{w}.woff2', 'data:font/woff2;base64,' + b64)

html = open('index.html').read()
html = html.replace('<link rel="preload" href="assets/fonts/Pretendard-Regular.woff2" as="font" type="font/woff2" crossorigin />', '')
html = html.replace('<link rel="preload" href="assets/fonts/Pretendard-SemiBold.woff2" as="font" type="font/woff2" crossorigin />', '')
html = html.replace('<link rel="stylesheet" href="css/app.css" />', '<style>\n' + css + '\n</style>')
debug = '<script>window.addEventListener("error",function(e){var v=document.getElementById("view");v.innerHTML="<pre style=white-space:pre-wrap;color:#b00;font-size:12px>"+(e.message||"")+"\\n"+(e.filename||"")+":"+(e.lineno||"")+":"+(e.colno||"")+"\\n"+((e.error&&e.error.stack)||"")+"</pre>";});</script>'
html = html.replace('<script type="module" src="js/app.js"></script>', debug + '<script>\n' + js_bundle + '\n</script>')
html = html.replace('<link rel="icon" href="assets/favicon.svg" type="image/svg+xml" />', '')

out = sys.argv[1] if len(sys.argv) > 1 else 'app-preview.html'
open(out, 'w').write(html)
print(out, len(html))
