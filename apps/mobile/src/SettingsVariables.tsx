// ADR-210, ADR-326: the open piece's own variables and the fields bound to them (web VariablesPanel scope="design").
import {
  addDesignVariable,
  deleteDesignVariable,
  designScope,
  designVariableUsers,
  setDesignBinding,
  targetLabel,
  updateDesignVariable,
} from '@furniture-builder/core/variables';
import type { Design } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { Heading } from './form';
import { checked } from './pieceSettings';
import { designTargets, targetName } from './bindTargets';
import type { Apply } from './SettingsFields';
import { BindField, VariableList } from './VariableList';

export function PieceVariables({ design, apply }: { design: Design; apply: Apply }) {
  const put = (next: Design) => apply(checked(design, next));
  const vars = design.variables ?? [];
  const targets = designTargets(design);
  return (
    <>
      <VariableList
        intro={t(
          'Named numbers or formulas of this piece. Bind its sizes and divisions to them below; they travel with the piece into projects and templates.',
        )}
        vars={vars}
        add={(name, expr) => put(addDesignVariable(design, name, expr).design)}
        update={(id, patch) => put(updateDesignVariable(design, id, patch))}
        remove={(id) => put(deleteDesignVariable(design, id))}
        usersOf={(id) => {
          const users = designVariableUsers(design, id);
          return [
            ...(users.bindings ? [t('{n|# size|# sizes}', { n: users.bindings })] : []),
            ...users.vars.map((x) => x.name),
          ];
        }}
      />
      {!!targets.length && <Heading>{t('Fields that follow a variable')}</Heading>}
      {targets.map((target) => (
        <BindField
          key={`${design.id}:${target}`}
          label={targetName(design, target, targetLabel(target))}
          current={design.bindings?.find((b) => b.target === target)?.expr}
          vars={vars}
          scope={designScope(design)}
          onBind={(expr) => put(setDesignBinding(design, target, expr))}
        />
      ))}
    </>
  );
}
