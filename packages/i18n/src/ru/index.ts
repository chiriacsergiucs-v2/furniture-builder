/**
 * The Russian dictionary (ADR-153), one file per area so changes do not collide. `ru` holds text written in the
 * code (typed keys for `t`); `ruData` holds text from built-in data (looked up by `tr`, ADR-155).
 */
import { ru_account } from './account';
import { ru_android } from './android';
import { ru_appearance } from './appearance';
import { ru_assistant } from './assistant';
import { ru_base } from './base';
import { ru_catalog } from './catalog';
import { ru_core } from './core';
import { ru_core2 } from './core2';
import { data_catalog } from './data-catalog';
import { data_parts } from './data-parts';
import { data_wizard } from './data-wizard';
import { ru_editors } from './editors';
import { ru_flows } from './flows';
import { ru_info } from './info';
import { ru_inspector } from './inspector';
import { ru_kitchen } from './kitchen';
import { ru_material } from './material';
import { ru_native } from './native';
import { ru_native_catalog } from './native-catalog';
import { ru_native_output } from './native-output';
import { ru_native_parity5a } from './native-parity5a';
import { ru_nativeParity1 } from './native-parity1';
import { ru_native_parity4 } from './native-parity4';
import { ru_native_print } from './native-print';
import { ru_native_sellers } from './native-sellers';
import { ru_native_settings } from './native-settings';
import { ru_native_template } from './native-template';
import { ru_native_project } from './native-project';
import { ru_native_project2 } from './native-project2';
import { ru_native_parity5b } from './native-parity5b';
import { ru_nativeViewer } from './native-viewer';
import { ru_project } from './project';
import { ru_prints } from './prints';
import { ru_sellers } from './sellers';
import { ru_variables } from './variables';
import { ru_shell } from './shell';
import { ru_surfaces } from './surfaces';
import { ru_viewer } from './viewer';
import { ru_wizard } from './wizard';
import { ru_native_parity2 } from './native-parity2';
import { ru_native_parity3 } from './native-parity3';

export const ru = {
  ...ru_base,
  ...ru_shell,
  ...ru_project,
  ...ru_inspector,
  ...ru_viewer,
  ...ru_native,
  ...ru_native_catalog,
  ...ru_native_output,
  ...ru_native_parity5a,
  ...ru_nativeParity1,
  ...ru_native_print,
  ...ru_native_sellers,
  ...ru_native_settings,
  ...ru_native_template,
  ...ru_native_project,
  ...ru_native_project2,
  ...ru_native_parity5b,
  ...ru_native_parity2,
  ...ru_nativeViewer,
  ...ru_catalog,
  ...ru_editors,
  ...ru_account,
  ...ru_assistant,
  ...ru_core,
  ...ru_core2,
  ...ru_info,
  ...ru_wizard,
  ...ru_sellers,
  ...ru_variables,
  ...ru_material,
  ...ru_prints,
  ...ru_surfaces,
  ...ru_kitchen,
  ...ru_flows,
  ...ru_appearance,
  ...ru_android,
  ...ru_native_parity4,
  ...ru_native_parity3,
};

export const ruData: Record<string, string> = {
  ...data_parts,
  ...data_catalog,
  ...data_wizard,
};
