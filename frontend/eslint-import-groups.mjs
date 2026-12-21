const aliases = ['components', 'services', 'types', 'utils', 'lib', 'helpers'];

function group(node) {
    const name = node.source.value;
    if (!node.specifiers.length) return 0;
    if (/^(react|next)(\/|$)/.test(name)) return 1;
    if (name.startsWith('../')) return 5 + aliases.length;
    if (name.startsWith('./')) return 6 + aliases.length;
    if (!name.startsWith('@/')) return 2;
    const index = aliases.indexOf(name.split('/')[1]);
    return 3 + (index < 0 ? aliases.length : index);
}

// eslint-plugin-import 2.32 uses a removed ESLint 10 API when fixing group spacing.
export const importGroups = {
    meta: { type: 'layout', fixable: 'whitespace', schema: [] },
    create(context) {
        const source = context.sourceCode;
        function check(nodes) {
            if (nodes.length < 2) return;
            const range = [nodes[0].range[0], nodes.at(-1).range[1]];
            const sorted = [...nodes].sort(
                (a, b) =>
                    group(a) - group(b) ||
                    (group(a) === 0 ? 0 : a.source.value.localeCompare(b.source.value, 'en') || Number(b.importKind === 'type') - Number(a.importKind === 'type')),
            );
            const eol = source.text.includes('\r\n') ? '\r\n' : '\n';
            const text = sorted
                .map((node, i) => {
                    const gap = i === 0 ? '' : group(node) === group(sorted[i - 1]) ? eol : eol + eol;
                    return gap + source.getText(node);
                })
                .join('');
            if (text !== source.text.slice(...range)) {
                context.report({ node: nodes[0], message: 'Sort imports and separate module groups.', fix: (fixer) => fixer.replaceTextRange(range, text) });
            }
        }
        return {
            Program({ body }) {
                let block = [];
                for (const node of body) {
                    // Preserve comment ownership and the order of side-effect imports.
                    if (
                        node.type !== 'ImportDeclaration' ||
                        source.getCommentsBefore(node).length ||
                        source.getCommentsAfter(node).length ||
                        (!node.specifiers.length && block.at(-1)?.specifiers.length)
                    ) {
                        check(block);
                        block = [];
                    }
                    if (node.type === 'ImportDeclaration' && !source.getCommentsBefore(node).length && !source.getCommentsAfter(node).length) block.push(node);
                }
                check(block);
            },
        };
    },
};
