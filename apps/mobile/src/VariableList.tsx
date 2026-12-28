// ADR-166, ADR-210, ADR-326: the variables of a piece or of a project: one list, one add form, the same checks, and the
// binding of a field to a variable or a formula.
import type { DesignVariable } from '@furniture-builder/core/types';
import {
  evaluateBinding,
  evaluatedText,
  evaluateVariables,
  nameProblem,
} from '@furniture-builder/core/variables';
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Button } from './Button';
import { Commit, Heading, Input, Line, Note, Status } from './form';
import { useUnsaved } from './leaveGuard';
import { Fold } from './SettingsFields';
import { confirm } from './projectFields';

export function VariableList(props: {
  intro: string;
  vars: DesignVariable[];
  add: (name: string, expr: string) => void;
  update: (id: string, patch: { name?: string; expr?: string }) => void;
  remove: (id: string) => void;
  /** What uses the variable, named for the delete question. */
  usersOf: (id: string) => string[];
}) {
  const { vars } = props;
  const [name, setName] = useState('');
  const [expr, setExpr] = useState('');
  const [message, setMessage] = useState<string>();
  // A refused name goes back to the stored one.
  const [round, setRound] = useState(0);
  useUnsaved(name || expr ? t('Discard what you typed?') : undefined);
  const values = evaluateVariables(vars);
  const submit = () => {
    const problem = nameProblem(name, vars);
    if (problem || !expr.trim())
      return setMessage(problem ?? t('A variable needs a value or a formula.'));
    props.add(name, expr);
    setName('');
    setExpr('');
    setMessage(undefined);
  };
  return (
    <>
      <Heading>{t('Variables')}</Heading>
      <Note>{props.intro}</Note>
      {vars.map((v) => {
        const r = values.get(v.id)!;
        const users = props.usersOf(v.id);
        return (
          <Fold key={v.id} title={`${v.name} = ${evaluatedText(r)}`}>
            <Commit
              key={`n:${v.name}:${round}`}
              label={t('Name of {name}', { name: v.name })}
              value={v.name}
              onCommit={(text) => {
                const next = text.trim();
                const problem = nameProblem(
                  next,
                  vars.filter((x) => x.id !== v.id),
                );
                setRound((n) => n + 1);
                setMessage(problem ?? undefined);
                if (!problem) props.update(v.id, { name: next });
              }}
            />
            <Commit
              key={`e:${v.expr}`}
              label={t('Value of {name}', { name: v.name })}
              value={v.expr}
              onCommit={(text) => props.update(v.id, { expr: text.trim() })}
            />
            <Note>
              {users.length ? t('Used by: {list}', { list: users.join(', ') }) : t('not used')}
            </Note>
            <Button
              label={t('Delete {name}', { name: v.name })}
              onPress={() =>
                confirm(
                  users.length
                    ? t('Delete “{name}”? Used by: {list}. They keep their current numbers.', {
                        name: v.name,
                        list: users.join(', '),
                      })
                    : t('Delete “{name}”?', { name: v.name }),
                  t('Delete'),
                  () => props.remove(v.id),
                )
              }
            />
          </Fold>
        );
      })}
      <Input label={t('New variable')} value={name} onChangeText={setName} autoCapitalize="none" />
      <Input
        label={t('Value or formula')}
        value={expr}
        onChangeText={setExpr}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button label={t('Add variable')} onPress={submit} />
      <Status text={message} error />
    </>
  );
}

/** One bindable field: what it follows, and a formula to give it or take away. */
export function BindField(props: {
  label: string;
  current: string | undefined;
  vars: readonly { id: string; name: string }[];
  scope: ReadonlyMap<string, number>;
  onBind: (expr: string | null) => void;
}) {
  const { current, scope } = props;
  const [typed, setTyped] = useState<string>();
  const expr = typed ?? current ?? '';
  useUnsaved(
    typed !== undefined && typed !== (current ?? '') ? t('Discard what you typed?') : undefined,
  );
  const preview = expr.trim() ? evaluateBinding(expr, scope) : undefined;
  const now = current === undefined ? undefined : evaluateBinding(current, scope);
  const shown =
    now === undefined
      ? t('not bound')
      : now.value === undefined
        ? t('{expr}: {problem}', { expr: current!, problem: now.problem ?? '' })
        : t('{expr} = {n}', { expr: current!, n: now.value });
  return (
    <Fold title={`${props.label}: ${shown}`}>
      {!props.vars.length && <Note>{t('No variables yet. Add one first.')}</Note>}
      {props.vars.map((v) => (
        <Button
          key={v.id}
          label={`${v.name} = ${scope.get(v.name) ?? '?'}`}
          name={t('Use {name} for {field}', { name: v.name, field: props.label })}
          on={expr.trim().toLowerCase() === v.name.toLowerCase()}
          onPress={() => setTyped(v.name)}
        />
      ))}
      <Input
        label={t('Formula for {field}', { field: props.label })}
        value={expr}
        onChangeText={setTyped}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {preview && (
        <Line>
          {preview.value === undefined
            ? preview.problem
            : t('= {text}', { text: evaluatedText(preview) })}
        </Line>
      )}
      <Button
        label={t('Bind {field}', { field: props.label })}
        disabled={preview?.value === undefined || expr === current}
        onPress={() => {
          setTyped(undefined);
          props.onBind(expr);
        }}
      />
      {current !== undefined && (
        <Button
          label={t('Unbind {field}', { field: props.label })}
          onPress={() => {
            setTyped(undefined);
            props.onBind(null);
          }}
        />
      )}
    </Fold>
  );
}
