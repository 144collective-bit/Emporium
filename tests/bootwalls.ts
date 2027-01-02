// What the site does to the city's walls and ground as it boots, for every visitor, and then for everyone on foot, read
// out of its own code (index.ts, walk.ts) rather than written out again: the game server must do the same (server/src/walls.ts), and the tests
// compare it with this (tests/serverstart.test.ts). So a step added to the boot is a step the server is held to.
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { build } from 'esbuild';
import ts from 'typescript';

const CITY = 'src/scripts/city3d';
const BOOT = `${CITY}/index.ts`;
/** The two ways the walls and the ground a shot meets are changed once they're laid (solids.ts, rolls.ts) */
const CHANGES = ['addSolids', 'flattenRolls'];
/**
 * What else the boot calls in the modules the walls and the ground are laid by, for what it does and not for an answer:
 * none of it touches what a shot meets. Anything new fails until it's either done by walls.ts or put here
 */
const HARMLESS = ['DEEP.draw', 'setDeckLook', 'setFlatOpen', 'setRooms', 'showNight'];
/** Going on foot, as everyone online is: its steps come after the boot's */
const WALK = `${CITY}/walk.ts`;
/** The site worker does the boot's steps again on its own copy of the ground */
const WORKER = `${CITY}/sitework.ts`;

type Inputs = Record<string, { imports: { path: string; kind: string; external?: boolean }[] }>;
/** A file and everything it can't load without */
function needs(inputs: Inputs, from: string[]) {
  const all = new Set(from);
  for (const f of all) for (const i of inputs[f]?.imports ?? []) if (i.kind === 'import-statement' && !i.external) all.add(i.path);
  return all;
}

/** The calls in a file made for what they do (nothing takes their answer) to names from `from`: the name as it's exported, and the call */
function calls(file: string, from: Set<string>, text = readFileSync(file, 'utf8')) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const names = new Map<string, string>();
  for (const s of source.statements) {
    if (!ts.isImportDeclaration(s) || !ts.isStringLiteral(s.moduleSpecifier) || !s.importClause?.namedBindings) continue;
    if (!from.has(`${posix.join(posix.dirname(file), s.moduleSpecifier.text)}.ts`)) continue;
    const b = s.importClause.namedBindings;
    if (ts.isNamespaceImport(b)) names.set(b.name.text, '');
    else for (const e of b.elements) names.set(e.name.text, (e.propertyName ?? e.name).text);
  }
  const found: { name: string; call: ts.CallExpression }[] = [];
  const quiet = (p: ts.Node): boolean =>
    ts.isVoidExpression(p) || ts.isAwaitExpression(p) || ts.isParenthesizedExpression(p) || ts.isConditionalExpression(p) ||
    (ts.isBinaryExpression(p) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.CommaToken].includes(p.operatorToken.kind));
  const look = (n: ts.Node) => {
    if (ts.isCallExpression(n)) {
      const path: string[] = [];
      let root: ts.Expression = n.expression;
      while (ts.isPropertyAccessExpression(root)) [root, path[path.length]] = [root.expression, root.name.text];
      let p = n.parent;
      while (quiet(p)) p = p.parent;
      const name = ts.isIdentifier(root) ? names.get(root.text) : undefined;
      // (going through a list changes nothing by itself)
      if (name !== undefined && ts.isExpressionStatement(p) && path[0] !== 'forEach') found.push({ name: [name, ...path.reverse()].filter(Boolean).join('.'), call: n });
    }
    ts.forEachChild(n, look);
  };
  look(source);
  return { source, names, found };
}

const at = (n: ts.Node) => `${n.getSourceFile().fileName}:${n.getSourceFile().getLineAndCharacterOfPosition(n.getStart()).line + 1}`;

/**
 * The calls in a file that change the walls or the ground, in order (`text`: the file's own, or a test's). Each must be
 * a plain statement: named any other way (handed on, renamed, called for a callback's answer) it's an error, as it
 * can't be told here what it adds
 */
export function changesIn(file: string, from: Set<string>, text?: string) {
  const { source, names, found } = calls(file, from, text);
  const changes = found.filter((c) => CHANGES.includes(c.name));
  const read = new Set<ts.Node>(changes.map(({ call: { expression: e } }) => (ts.isPropertyAccessExpression(e) ? e.name : e)));
  const look = (n: ts.Node) => {
    if (ts.isImportDeclaration(n)) return;
    const named = (ts.isIdentifier(n) || ts.isStringLiteralLike(n)) && (CHANGES.includes(n.text) || CHANGES.includes(names.get(n.text) ?? ''));
    // (solids.ts's and rolls.ts's own: where each is written)
    if (named && !read.has(n) && !(ts.isFunctionDeclaration(n.parent) && n.parent.name === n)) throw new Error(`${at(n)}: ${n.text} changes the walls or the ground, and can only be read here as a plain statement of its own, \`${n.text}(...);\``);
    ts.forEachChild(n, look);
  };
  look(source);
  return changes;
}

/** The same for a file whose steps the server must take (index.ts, walk.ts): none may be taken only sometimes */
export function stepsIn(file: string, from: Set<string>, text?: string) {
  const steps = changesIn(file, from, text);
  for (const { call } of steps)
    for (let p: ts.Node = call; p; p = p.parent)
      if (ts.isIfStatement(p) || ts.isConditionalExpression(p) || (ts.isBinaryExpression(p) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(p.operatorToken.kind)))
        throw new Error(`${at(call)}: ${call.getText()} is done only sometimes (${at(p)}), and the server can't tell when`);
  return steps;
}

/** A step's argument as it is: names looked up in `known`, by what they're exported as */
function value(e: ts.Expression, known: Record<string, unknown>): any {
  if (ts.isArrayLiteralExpression(e)) return e.elements.flatMap((x) => (ts.isSpreadElement(x) ? value(x.expression, known) : [value(x, known)]));
  if (e.kind === ts.SyntaxKind.TrueKeyword || e.kind === ts.SyntaxKind.FalseKeyword) return e.kind === ts.SyntaxKind.TrueKeyword;
  const name = ts.isPropertyAccessExpression(e) ? e.name.text : e.getText();
  if (!(name in known)) throw new Error(`the site's walls now come from ${e.getText()} too (${e.getSourceFile().fileName}): do the same in server/src/walls.ts, and give this test its module, or pass the module's own name straight to the call`);
  return known[name];
}

/** The boot's steps on the walls and the ground, in its order. An error if the boot does anything to them this can't account for */
export async function bootSteps(known: Record<string, unknown>): Promise<{ step: string; args: any[] }[]> {
  const { metafile } = await build({ entryPoints: [BOOT], bundle: true, write: false, metafile: true, format: 'esm', splitting: true, outdir: 'out', packages: 'external', logLevel: 'error', loader: { '.glb': 'empty', '.png': 'empty', '.bin': 'empty', '.webp': 'empty' } });
  const inputs = metafile.inputs as Inputs;
  const laid = needs(inputs, [`${CITY}/solids.ts`, `${CITY}/rolls.ts`]);
  // (what index.ts can't start without, and what it goes on to fetch itself)
  const boot = needs(inputs, [BOOT, ...inputs[BOOT].imports.filter((i) => i.kind === 'dynamic-import' && !i.external).map((i) => i.path)]);
  const booted = stepsIn(BOOT, laid).map((c) => c.call.getText());
  const own = changesIn(WORKER, laid).find((c) => !booted.includes(c.call.getText()));
  if (own) throw new Error(`${WORKER} does ${own.call.getText()}, and ${BOOT} doesn't: the site's own two copies of the ground differ`);
  const odd = [...boot].filter((f) => ![BOOT, WALK, WORKER].includes(f) && f.endsWith('.ts') && changesIn(f, laid).length);
  if (odd.length) throw new Error(`the boot changes the walls or the ground in ${odd.join(', ')} too: server/src/walls.ts must do the same`);
  const steps = calls(BOOT, laid).found.filter((c) => !HARMLESS.includes(c.name));
  const strange = steps.filter((c) => !CHANGES.includes(c.name));
  if (strange.length) throw new Error(`index.ts calls ${strange.map((c) => c.name).join(', ')}, in a module the walls or the ground are laid by: if it changes what a shot meets, server/src/walls.ts must do it too; if not, it goes in HARMLESS (tests/bootwalls.ts)`);
  return [...steps, ...stepsIn(WALK, laid)].map((c) => ({ step: c.name, args: c.call.arguments.map((a) => value(a, known)) }));
}
