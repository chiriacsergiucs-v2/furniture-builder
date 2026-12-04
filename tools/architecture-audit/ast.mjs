// Everything read from a file's syntax tree (TypeScript compiler API, no type checker): top-level symbols, import
// records and per-function metrics. The counting rules are repeated as text in `METHOD` (run.mjs writes them into
// the data files), so a reader of the JSON does not need this file.
import ts from 'typescript';

const K = ts.SyntaxKind;

export const METHOD = {
  parser:
    'ts.createSourceFile per file (ScriptTarget.Latest, setParentNodes), syntax only: no type checker, no program. ' +
    '.tsx is parsed as TSX, .ts/.mts as TS, .mjs/.js as JS.',
  symbols:
    'Top-level statements of each deep production file. kind: function | hook | component | class | const | variable ' +
    '(let/var) | type | interface | enum | namespace | re-export. A function declaration, or a const whose initialiser ' +
    'is an arrow/function expression, is a "hook" when its name matches /^use[A-Z0-9]/; else a "component" when the ' +
    'file is .tsx, the name is PascalCase and the function body contains JSX; else a "function". A PascalCase const ' +
    'in a .tsx file initialised by a call to memo, forwardRef or lazy (optionally React.x) is a "component". ' +
    '`export { a as b }` lists the local declaration under the exported name with `localName`; `export … from` and ' +
    '`export *` are kind "re-export" with `from`; a re-exported import binding is "re-export"; `export default <expr>` ' +
    'is named "default". `internal` holds the top-level declarations that are not exported (imports are not symbols).',
  loc: 'loc = number of lines of the file at the audited commit (a trailing newline does not start a line).',
  lloc:
    'lloc = lines holding at least one non-whitespace character of a syntax token (leaves of node.getChildren(), ' +
    'JSDoc nodes skipped). Comment-only and blank lines are not counted; every non-blank line of a multi-line ' +
    'template literal or JSX text is counted.',
  functions:
    'A function is a FunctionDeclaration, FunctionExpression, ArrowFunction, MethodDeclaration, Constructor, ' +
    'GetAccessor or SetAccessor with a body. Each is measured alone: a nested function is its own function and adds ' +
    'nothing to the function around it. Code outside any function is measured as the pseudo-function "(module)", ' +
    'which counts in the complexity sums and maxima but not in `functions` or `longestFunction`.',
  cyclomatic:
    'Per function: 1 + one for each if, conditional expression (?:), for, for-in, for-of, while, do, case clause ' +
    '(not default), catch clause, and each &&, ||, ??, &&=, ||=, ??= operator. Optional chaining is not counted. ' +
    'cyclomaticMax is the largest function value of the file, cyclomaticSum the sum over its functions and "(module)".',
  cognitive:
    'Approximation of SonarSource cognitive complexity, per function: +1 plus the current nesting level for if, ?:, ' +
    'switch, for/for-in/for-of, while, do and catch; +1 (no nesting penalty) for each else-if and each else; +1 for ' +
    'each run of the same logical operator (&&, ||, ??) in a logical expression; +1 for a labelled break or continue. ' +
    'Nesting grows inside the bodies of if/else, ?: branches, switch, loops and catch. Deviations from the Sonar ' +
    'rules: a nested function starts at nesting 0 and is scored on its own instead of adding to its parent; ' +
    'recursion is not detected; parentheses start a new operator run.',
  nesting:
    'nestingMax = deepest nesting of control-flow statements inside one function: if (an else-if stays on the level ' +
    'of its if), for/for-in/for-of, while, do, switch and try (catch and finally are on the level of the try). ' +
    'Conditional expressions and nested functions do not add a level.',
  longestFunction:
    'Lines from the first token of the function to its last (inclusive). The name is the declared name, else the ' +
    'variable or property it is assigned to, else "(callback of <callee>)", else "(anonymous)".',
};

export function parse(path, text) {
  const kind = path.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : /\.m?ts$/.test(path)
      ? ts.ScriptKind.TS
      : ts.ScriptKind.JS;
  return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
}

const lineOf = (sf, pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
const startLine = (sf, node) => lineOf(sf, node.getStart(sf));
const hasModifier = (node, kind) => (ts.getModifiers(node) ?? []).some((m) => m.kind === kind);
const isFunctionLike = (n) =>
  (ts.isFunctionDeclaration(n) ||
    ts.isFunctionExpression(n) ||
    ts.isArrowFunction(n) ||
    ts.isMethodDeclaration(n) ||
    ts.isConstructorDeclaration(n) ||
    ts.isGetAccessorDeclaration(n) ||
    ts.isSetAccessorDeclaration(n)) &&
  n.body !== undefined;

function unwrap(expr) {
  let e = expr;
  while (
    e &&
    (ts.isParenthesizedExpression(e) ||
      ts.isAsExpression(e) ||
      ts.isSatisfiesExpression(e) ||
      ts.isNonNullExpression(e))
  )
    e = e.expression;
  return e;
}

function containsJsx(node) {
  let found = false;
  const visit = (n) => {
    if (found) return;
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) found = true;
    else ts.forEachChild(n, visit);
  };
  visit(node);
  return found;
}

const PASCAL = /^[A-Z][A-Za-z0-9]*$/;
const WRAPPERS = new Set(['memo', 'forwardRef', 'lazy']);

function functionKind(name, fn, isTsx) {
  if (/^use[A-Z0-9]/.test(name)) return 'hook';
  if (isTsx && PASCAL.test(name) && containsJsx(fn)) return 'component';
  return 'function';
}

function variableKind(name, decl, isConst, isTsx) {
  const init = unwrap(decl.initializer);
  if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)))
    return functionKind(name, init, isTsx);
  if (init && ts.isCallExpression(init) && isTsx && PASCAL.test(name)) {
    const callee = init.expression;
    const calleeName = ts.isIdentifier(callee)
      ? callee.text
      : ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : '';
    if (WRAPPERS.has(calleeName)) return 'component';
  }
  return isConst ? 'const' : 'variable';
}

function bindingNames(name, out = []) {
  if (ts.isIdentifier(name)) out.push(name);
  else for (const el of name.elements) if (!ts.isOmittedExpression(el)) bindingNames(el.name, out);
  return out;
}

/** Top-level declarations: { exports: [...], internal: [...] } (see METHOD.symbols). */
export function collectSymbols(sf) {
  const isTsx = sf.fileName.endsWith('.tsx');
  const locals = new Map(); // name -> { kind, line, exported }
  const imports = new Map(); // local binding -> module specifier
  const exports = [];
  const declare = (name, kind, node, exported, isDefault) => {
    const row = { name, kind, line: startLine(sf, node) };
    locals.set(name, row);
    if (isDefault)
      exports.push({
        name: 'default',
        kind,
        line: row.line,
        ...(name !== 'default' ? { localName: name } : {}),
      });
    else if (exported) exports.push({ ...row });
    row.exported = exported || isDefault;
  };
  const pending = []; // export { a as b } and export default <identifier>, resolved once all locals are known

  for (const st of sf.statements) {
    const exported = ts.canHaveModifiers(st) && hasModifier(st, K.ExportKeyword);
    const isDefault = exported && hasModifier(st, K.DefaultKeyword);
    if (ts.isImportDeclaration(st)) {
      const c = st.importClause;
      const spec = st.moduleSpecifier.text;
      if (c?.name) imports.set(c.name.text, spec);
      if (c?.namedBindings) {
        if (ts.isNamespaceImport(c.namedBindings)) imports.set(c.namedBindings.name.text, spec);
        else for (const el of c.namedBindings.elements) imports.set(el.name.text, spec);
      }
    } else if (ts.isFunctionDeclaration(st)) {
      const name = st.name?.text ?? 'default';
      declare(name, functionKind(name, st, isTsx), st, exported, isDefault);
    } else if (ts.isClassDeclaration(st))
      declare(st.name?.text ?? 'default', 'class', st, exported, isDefault);
    else if (ts.isInterfaceDeclaration(st))
      declare(st.name.text, 'interface', st, exported, isDefault);
    else if (ts.isTypeAliasDeclaration(st)) declare(st.name.text, 'type', st, exported, false);
    else if (ts.isEnumDeclaration(st)) declare(st.name.text, 'enum', st, exported, false);
    else if (ts.isModuleDeclaration(st)) declare(st.name.text, 'namespace', st, exported, false);
    else if (ts.isVariableStatement(st)) {
      const isConst = (st.declarationList.flags & ts.NodeFlags.Const) !== 0;
      for (const d of st.declarationList.declarations)
        for (const id of bindingNames(d.name))
          declare(
            id.text,
            ts.isIdentifier(d.name)
              ? variableKind(id.text, d, isConst, isTsx)
              : isConst
                ? 'const'
                : 'variable',
            d,
            exported,
            false,
          );
    } else if (ts.isExportAssignment(st)) {
      const e = unwrap(st.expression);
      if (ts.isIdentifier(e)) pending.push({ name: 'default', local: e.text, node: st });
      else {
        const kind =
          ts.isArrowFunction(e) || ts.isFunctionExpression(e)
            ? functionKind('default', e, isTsx)
            : ts.isClassExpression(e)
              ? 'class'
              : 'const';
        exports.push({ name: 'default', kind, line: startLine(sf, st) });
      }
    } else if (ts.isExportDeclaration(st)) {
      const line = startLine(sf, st);
      const typeOnly = st.isTypeOnly ? { typeOnly: true } : {};
      if (st.moduleSpecifier) {
        const from = st.moduleSpecifier.text;
        if (!st.exportClause)
          exports.push({ name: '*', kind: 're-export', line, from, ...typeOnly });
        else if (ts.isNamespaceExport(st.exportClause))
          exports.push({
            name: st.exportClause.name.text,
            kind: 're-export',
            line,
            from,
            ...typeOnly,
          });
        else
          for (const el of st.exportClause.elements)
            exports.push({
              name: el.name.text,
              kind: 're-export',
              line,
              from,
              ...(el.propertyName ? { localName: el.propertyName.text } : {}),
              ...(st.isTypeOnly || el.isTypeOnly ? { typeOnly: true } : {}),
            });
      } else if (st.exportClause && ts.isNamedExports(st.exportClause)) {
        for (const el of st.exportClause.elements)
          pending.push({ name: el.name.text, local: (el.propertyName ?? el.name).text, node: st });
      }
    }
  }
  for (const p of pending) {
    const local = locals.get(p.local);
    const renamed = p.local !== p.name ? { localName: p.local } : {};
    if (local) {
      exports.push({ name: p.name, kind: local.kind, line: local.line, ...renamed });
      local.exported = true;
    } else if (imports.has(p.local))
      exports.push({
        name: p.name,
        kind: 're-export',
        line: startLine(sf, p.node),
        from: imports.get(p.local),
        ...renamed,
      });
    else exports.push({ name: p.name, kind: 'const', line: startLine(sf, p.node), ...renamed });
  }
  const byLine = (a, b) => a.line - b.line || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  const internal = [...locals.values()]
    .filter((l) => !l.exported)
    .map(({ name, kind, line }) => ({ name, kind, line }));
  return { exports: exports.sort(byLine), internal: internal.sort(byLine) };
}

const literalText = (n) =>
  n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null;
const isImportMeta = (n) =>
  ts.isMetaProperty(n) && n.keywordToken === K.ImportKeyword && n.name.text === 'meta';

/** Names read from a dynamic import: `const { a } = await import()` or `import().then((m) => m.a)`; else ['*']. */
function dynamicSymbols(call) {
  let p = call.parent;
  if (ts.isAwaitExpression(p)) {
    p = p.parent;
    while (ts.isParenthesizedExpression(p)) p = p.parent;
    if (ts.isVariableDeclaration(p) && ts.isObjectBindingPattern(p.name))
      return p.name.elements.map((el) => (el.propertyName ?? el.name).getText());
    if (ts.isPropertyAccessExpression(p)) return [p.name.text];
    return ['*'];
  }
  if (ts.isPropertyAccessExpression(p) && p.name.text === 'then' && ts.isCallExpression(p.parent)) {
    const cb = p.parent.arguments[0];
    if (
      cb &&
      (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) &&
      cb.parameters.length === 1
    ) {
      const param = cb.parameters[0].name;
      if (ts.isObjectBindingPattern(param))
        return param.elements.map((el) => (el.propertyName ?? el.name).getText());
      const names = new Set();
      let whole = false;
      const visit = (n) => {
        if (ts.isIdentifier(n) && n.text === param.text && n.parent !== cb.parameters[0]) {
          if (ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n)
            names.add(n.parent.name.text);
          else whole = true;
        }
        ts.forEachChild(n, visit);
      };
      visit(cb.body);
      if (!whole && names.size) return [...names];
    }
  }
  return ['*'];
}

/**
 * Import records of a file: [{ spec, kind, symbols, line, via? }] plus globs and non-literal dynamic imports.
 * kind: static | type | dynamic. A declaration mixing value and `type` specifiers yields one static and one type record.
 */
export function collectImports(sf) {
  const records = [];
  const globs = [];
  const nonLiteral = [];
  const add = (spec, kind, symbols, node, via) =>
    records.push({ spec, kind, symbols, line: startLine(sf, node), ...(via ? { via } : {}) });

  const visit = (n) => {
    if (ts.isImportDeclaration(n)) {
      const spec = n.moduleSpecifier.text;
      const c = n.importClause;
      if (!c) add(spec, 'static', [], n, 'side-effect');
      else {
        const value = [];
        const type = [];
        const whole = c.isTypeOnly ? type : value;
        if (c.name) whole.push('default');
        if (c.namedBindings) {
          if (ts.isNamespaceImport(c.namedBindings)) whole.push('*');
          else
            for (const el of c.namedBindings.elements)
              (c.isTypeOnly || el.isTypeOnly ? type : value).push(
                (el.propertyName ?? el.name).text,
              );
        }
        if (value.length || (!type.length && !c.isTypeOnly)) add(spec, 'static', value, n);
        if (type.length || (c.isTypeOnly && !value.length && !type.length))
          add(spec, 'type', type, n);
      }
    } else if (ts.isExportDeclaration(n) && n.moduleSpecifier) {
      const spec = n.moduleSpecifier.text;
      if (!n.exportClause || ts.isNamespaceExport(n.exportClause))
        add(spec, n.isTypeOnly ? 'type' : 'static', ['*'], n, 're-export');
      else {
        const value = [];
        const type = [];
        for (const el of n.exportClause.elements)
          (n.isTypeOnly || el.isTypeOnly ? type : value).push((el.propertyName ?? el.name).text);
        if (value.length) add(spec, 'static', value, n, 're-export');
        if (type.length) add(spec, 'type', type, n, 're-export');
      }
    } else if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference)) {
      const spec = literalText(n.moduleReference.expression);
      if (spec) add(spec, n.isTypeOnly ? 'type' : 'static', ['*'], n);
    } else if (ts.isImportTypeNode(n)) {
      const spec = ts.isLiteralTypeNode(n.argument) ? literalText(n.argument.literal) : null;
      if (spec)
        add(
          spec,
          'type',
          [n.qualifier ? n.qualifier.getText(sf).split('.')[0] : '*'],
          n,
          'import-type',
        );
    } else if (ts.isCallExpression(n) && n.expression.kind === K.ImportKeyword) {
      const spec = literalText(n.arguments[0]);
      if (spec) add(spec, 'dynamic', dynamicSymbols(n), n);
      else nonLiteral.push({ line: startLine(sf, n), text: n.getText(sf).slice(0, 120) });
    } else if (
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      n.expression.name.text === 'glob' &&
      isImportMeta(n.expression.expression)
    ) {
      const arg = n.arguments[0];
      const patterns =
        arg && ts.isArrayLiteralExpression(arg)
          ? arg.elements.map(literalText)
          : [literalText(arg)];
      const opts = n.arguments[1];
      const eager =
        !!opts &&
        ts.isObjectLiteralExpression(opts) &&
        opts.properties.some(
          (p) =>
            ts.isPropertyAssignment(p) &&
            p.name.getText(sf) === 'eager' &&
            p.initializer.kind === K.TrueKeyword,
        );
      globs.push({ patterns: patterns.filter((p) => p !== null), eager, line: startLine(sf, n) });
    } else if (
      ts.isNewExpression(n) &&
      ts.isIdentifier(n.expression) &&
      n.expression.text === 'URL' &&
      n.arguments?.length === 2
    ) {
      const spec = literalText(n.arguments[0]);
      const base = n.arguments[1];
      if (
        spec &&
        /^\.\.?\//.test(spec) &&
        ts.isPropertyAccessExpression(base) &&
        base.name.text === 'url' &&
        isImportMeta(base.expression)
      ) {
        const worker =
          ts.isNewExpression(n.parent) &&
          ts.isIdentifier(n.parent.expression) &&
          /Worker$/.test(n.parent.expression.text);
        add(spec, 'dynamic', ['*'], n, worker ? 'worker-url' : 'asset-url');
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return { records, globs, nonLiteral };
}

function functionName(sf, fn) {
  const own =
    fn.name &&
    (ts.isIdentifier(fn.name) || ts.isStringLiteral(fn.name) || ts.isPrivateIdentifier(fn.name))
      ? fn.name.text
      : null;
  const p = fn.parent;
  if (
    ts.isConstructorDeclaration(fn) ||
    ts.isMethodDeclaration(fn) ||
    ts.isGetAccessorDeclaration(fn) ||
    ts.isSetAccessorDeclaration(fn)
  ) {
    const owner =
      (ts.isClassDeclaration(p) || ts.isClassExpression(p)) && p.name ? `${p.name.text}.` : '';
    return owner + (ts.isConstructorDeclaration(fn) ? 'constructor' : (own ?? fn.name.getText(sf)));
  }
  if (own) return own;
  let holder = p;
  while (
    ts.isParenthesizedExpression(holder) ||
    ts.isAsExpression(holder) ||
    ts.isSatisfiesExpression(holder)
  )
    holder = holder.parent;
  if (ts.isVariableDeclaration(holder) && ts.isIdentifier(holder.name)) return holder.name.text;
  if (ts.isPropertyAssignment(holder) || ts.isPropertyDeclaration(holder))
    return holder.name.getText(sf);
  if (ts.isBinaryExpression(holder) && holder.operatorToken.kind === K.EqualsToken)
    return holder.left.getText(sf).slice(0, 60);
  if (ts.isCallExpression(holder)) {
    const callee = holder.expression;
    const text = ts.isIdentifier(callee)
      ? callee.text
      : ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : 'call';
    // A callback handed to a wrapper keeps the wrapped name: const X = memo(function () {…}) or useCallback(…).
    let up = holder.parent;
    while (up && (ts.isCallExpression(up) || ts.isParenthesizedExpression(up))) up = up.parent;
    if (up && ts.isVariableDeclaration(up) && ts.isIdentifier(up.name))
      return `${up.name.text} (callback of ${text})`;
    return `(callback of ${text})`;
  }
  if (ts.isExportAssignment(holder)) return 'default';
  if (ts.isJsxExpression(holder) && ts.isJsxAttribute(holder.parent))
    return `(${holder.parent.name.getText(sf)} handler)`;
  return '(anonymous)';
}

const LOGICAL = new Set([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken]);
const LOGICAL_ASSIGN = new Set([
  K.AmpersandAmpersandEqualsToken,
  K.BarBarEqualsToken,
  K.QuestionQuestionEqualsToken,
]);
const isLogical = (n) => ts.isBinaryExpression(n) && LOGICAL.has(n.operatorToken.kind);

/** Number of runs of the same logical operator in one logical expression (a && b && c || d -> 2). */
function operatorRuns(root) {
  const ops = [];
  const walk = (n) => {
    if (isLogical(n)) {
      walk(n.left);
      ops.push(n.operatorToken.kind);
      walk(n.right);
    }
  };
  walk(root);
  let runs = 0;
  for (let i = 0; i < ops.length; i += 1) if (i === 0 || ops[i] !== ops[i - 1]) runs += 1;
  return runs;
}

/** Per-function metrics of a file (see METHOD.cyclomatic, cognitive, nesting, longestFunction). */
export function collectFunctions(sf) {
  const fns = [];
  const open = (name, node) => ({
    name,
    line: startLine(sf, node),
    lines: lineOf(sf, node.getEnd()) - startLine(sf, node) + 1,
    cyclomatic: 1,
    cognitive: 0,
    nesting: 0,
  });
  const moduleFn = open('(module)', sf);

  const visit = (n, fn, cog, ctl) => {
    const each = (child, c = cog, l = ctl) => child && visit(child, fn, c, l);
    const children = (c = cog, l = ctl) => ts.forEachChild(n, (child) => visit(child, fn, c, l));
    if (isFunctionLike(n)) {
      const inner = open(functionName(sf, n), n);
      ts.forEachChild(n, (child) => visit(child, inner, 0, 0));
      fns.push(inner);
      return;
    }
    switch (n.kind) {
      case K.IfStatement: {
        const elseIf = ts.isIfStatement(n.parent) && n.parent.elseStatement === n;
        // An else-if is visited with the levels of its own if: cog and ctl here are already those of the chain head.
        const level = elseIf ? ctl : ctl + 1;
        fn.cyclomatic += 1;
        fn.cognitive += elseIf ? 1 : 1 + cog;
        fn.nesting = Math.max(fn.nesting, level);
        each(n.expression);
        each(n.thenStatement, cog + 1, level);
        if (n.elseStatement) {
          if (ts.isIfStatement(n.elseStatement)) each(n.elseStatement, cog, level);
          else {
            fn.cognitive += 1;
            each(n.elseStatement, cog + 1, level);
          }
        }
        return;
      }
      case K.ConditionalExpression:
        fn.cyclomatic += 1;
        fn.cognitive += 1 + cog;
        each(n.condition);
        each(n.whenTrue, cog + 1);
        each(n.whenFalse, cog + 1);
        return;
      case K.ForStatement:
      case K.ForInStatement:
      case K.ForOfStatement:
      case K.WhileStatement:
      case K.DoStatement:
        fn.cyclomatic += 1;
        fn.cognitive += 1 + cog;
        fn.nesting = Math.max(fn.nesting, ctl + 1);
        ts.forEachChild(n, (child) =>
          child === n.statement ? visit(child, fn, cog + 1, ctl + 1) : visit(child, fn, cog, ctl),
        );
        return;
      case K.SwitchStatement:
        fn.cognitive += 1 + cog;
        fn.nesting = Math.max(fn.nesting, ctl + 1);
        each(n.expression);
        each(n.caseBlock, cog + 1, ctl + 1);
        return;
      case K.CaseClause:
        fn.cyclomatic += 1;
        children();
        return;
      case K.TryStatement:
        fn.nesting = Math.max(fn.nesting, ctl + 1);
        children(cog, ctl + 1);
        return;
      case K.CatchClause:
        fn.cyclomatic += 1;
        fn.cognitive += 1 + cog;
        children(cog + 1, ctl);
        return;
      case K.BreakStatement:
      case K.ContinueStatement:
        if (n.label) fn.cognitive += 1;
        return;
      case K.BinaryExpression:
        if (LOGICAL.has(n.operatorToken.kind)) {
          fn.cyclomatic += 1;
          if (!isLogical(n.parent)) fn.cognitive += operatorRuns(n);
        } else if (LOGICAL_ASSIGN.has(n.operatorToken.kind)) fn.cyclomatic += 1;
        children();
        return;
      default:
        children();
    }
  };
  ts.forEachChild(sf, (child) => visit(child, moduleFn, 0, 0));
  return { functions: fns, module: moduleFn };
}

/** Lines holding code (see METHOD.lloc). */
export function logicalLines(sf) {
  const text = sf.text;
  const starts = sf.getLineStarts();
  const lines = new Set();
  const visit = (n) => {
    if (n.kind >= K.FirstJSDocNode && n.kind <= K.LastJSDocNode) return;
    const kids = n.getChildren(sf);
    if (kids.length === 0) {
      const from = n.getStart(sf);
      const to = n.getEnd();
      if (to <= from) return;
      const first = sf.getLineAndCharacterOfPosition(from).line;
      const last = sf.getLineAndCharacterOfPosition(to - 1).line;
      for (let l = first; l <= last; l += 1) {
        const a = Math.max(from, starts[l]);
        const b = Math.min(to, l + 1 < starts.length ? starts[l + 1] : text.length);
        if (/\S/.test(text.slice(a, b))) lines.add(l);
      }
      return;
    }
    for (const k of kids) visit(k);
  };
  visit(sf);
  return lines.size;
}
