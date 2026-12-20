import { existsSync, readFileSync } from 'node:fs'
import { relative } from 'node:path'
import ts from 'typescript'

const root = process.cwd()
const fileList = ts.sys.readDirectory(
  root,
  ['.ts', '.tsx', '.js', '.cjs', '.mjs', '.sql'],
  [
    '**/node_modules/**',
    '**/renderer/**',
    '**/out/**',
    '**/dist/**',
    '**/.next/**',
    '**/storybook-static/**',
    '**/next-env.d.ts',
  ],
  [
    'apps/**/*',
    'packages/**/*',
    'scripts/**/*',
    'tests/**/*',
    '.railway/**/*',
    'packages/ui/.storybook/**/*',
  ],
)
const raw = ts.readConfigFile('tsconfig.json', ts.sys.readFile)
const { options } = ts.parseJsonConfigFileContent(raw.config, ts.sys, root)
const program = ts.createProgram(
  fileList.filter((file) => !file.endsWith('.sql')),
  { ...options, allowJs: true },
)
const checker = program.getTypeChecker()
const issueList = []

const checkFile = (path) => {
  const file = relative(root, path).replaceAll('\\', '/')
  const fail = (line, message) => issueList.push(file + ':' + line + ' ' + message)
  if (file.endsWith('.sql')) {
    if (/\b(?:references|foreign\s+key)\b/i.test(readFileSync(path, 'utf8')))
      fail(1, 'No database foreign keys')
    return
  }
  const source = program.getSourceFile(path)
  const text = source.getFullText()
  if (file.endsWith('.stories.tsx') && !/\.(atom|molecule|organism)\.stories\.tsx$/.test(file))
    fail(1, 'Only document atoms, molecules and organisms in Storybook')
  if (file.endsWith('.stories.tsx') && /from ['"][^'"]+\.container['"]/.test(text))
    fail(1, 'Keep containers out of Storybook')

  const isUI = /\.(atom|molecule|organism)\.tsx$/.test(file)
  if (text.trimEnd().split('\n').length > 400) fail(401, 'Split this file into smaller units')
  if (isUI && !existsSync(path.replace(/\.tsx$/, '.stories.tsx')))
    fail(1, 'Missing colocated Storybook file')
  if (/\.container\.stories\./.test(file)) fail(1, 'Keep containers out of Storybook')
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text)
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if ([ts.SyntaxKind.SingleLineCommentTrivia, ts.SyntaxKind.MultiLineCommentTrivia].includes(token)) {
      const comment = scanner.getTokenText()
      if (!/^\/\/ TODO\b/.test(comment))
        fail(
          source.getLineAndCharacterOfPosition(scanner.getTokenPos()).line + 1,
          'Only TODO comments are permitted',
        )
    }
  }
  const checkName = (identifier, report) => {
    if (!ts.isIdentifier(identifier)) return
    const name = identifier.text
    const type = checker.getNonNullableType(checker.getTypeAtLocation(identifier))
    if (type.flags & ts.TypeFlags.BooleanLike && !/^is[A-Z]/.test(name))
      report('Boolean ' + name + ' needs an is prefix')
    if (checker.isArrayType(type) && !name.endsWith('List'))
      report('Array ' + name + ' needs a List suffix')
  }
  const visit = (node) => {
    const report = (message) =>
      fail(source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, message)
    if (ts.isIfStatement(node) && node.elseStatement) report('Use an early return instead of else')
    if (ts.isSwitchStatement(node)) report('Prefer an explicit lookup over switch')
    if (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node)) report('Use an arrow function')
    if (node.kind === ts.SyntaxKind.AnyKeyword) report('Use an explicit type instead of any')
    if (ts.isAsExpression(node) && ts.isAsExpression(node.expression)) report('Avoid double assertions')
    if (ts.isStatement(node) && node.getText(source).endsWith(';')) report('Remove trailing semicolon')
    if (ts.isTypeLiteralNode(node) && !ts.isTypeAliasDeclaration(node.parent))
      report('Name the inline object type')
    if (ts.isExportDeclaration(node) && node.moduleSpecifier)
      report('Import from the source instead of re-exporting')
    if (file.endsWith('/index.ts') && ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Export)
      report('Move exports to dedicated files')
    if (
      (ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
      node.getText(source).includes('\n')
    )
      report('Move multiline text into a separate file')
    if (
      ts.isVariableDeclaration(node) ||
      ts.isParameter(node) ||
      ts.isBindingElement(node) ||
      ts.isPropertySignature(node)
    )
      checkName(node.name, report)
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(source)
      if (/(^|\.)(useContext|createContext)$/.test(callee)) report('Use Redux or a hook')
      if (isUI && /(^|\.)(fetch|api|useDispatch|useSelector|useNavigate|useRouter|open)$/.test(callee))
        report('Keep business logic and navigation in containers')
    }
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(source) === 'subscribe' &&
      node.initializer.kind === ts.SyntaxKind.FalseKeyword
    )
      report('Keep RTK Query reads subscribed')
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText(source)
      if (['button', 'input', 'select', 'textarea'].includes(tag)) {
        const classes = node.attributes.properties.find(
          (prop) => ts.isJsxAttribute(prop) && prop.name.text === 'className',
        )
        if (!classes?.initializer?.getText(source).includes('-'))
          report('Add a semantic CSS class to ' + tag)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
}

fileList.forEach(checkFile)
if (issueList.length) {
  console.error(issueList.join('\n'))
  process.exitCode = 1
}
if (!issueList.length) console.log('Checked conventions in ' + fileList.length + ' source files')
