// @vitest-environment jsdom
// The phone app sets the language after importing the model, so a label must answer in the language of the moment it
// is read (ADR-153, ADR-326).
import { describe, expect, it } from 'vitest';
import { loadDictionary, setLang } from '@furniture-builder/i18n';
import { SETTING_LABEL } from '@furniture-builder/core/projectSettings';
import * as shopping from '@furniture-builder/core/shopping';

describe('labels of the model', () => {
  it('follow a language chosen after they were imported', async () => {
    const read = () => [Object.values(SETTING_LABEL)[0], shopping.NOT_COUNTED];
    const english = read();
    await loadDictionary('ru');
    setLang('ru');
    const russian = read();
    setLang('en');
    expect(russian[0]).not.toBe(english[0]);
    expect(russian[1]).not.toBe(english[1]);
    expect(read()).toEqual(english);
  });
});
