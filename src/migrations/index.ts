import * as migration_20250312_121853 from './20250312_121853';
import * as migration_20250314_140230 from './20250314_140230';
import * as migration_20250318_095854 from './20250318_095854';
import * as migration_20250321_094323 from './20250321_094323';
import * as migration_20250330_034707 from './20250330_034707';
import * as migration_20250407_053645 from './20250407_053645';
import * as migration_20250410_045337 from './20250410_045337';
import * as migration_20250415_101939 from './20250415_101939';
import * as migration_20250419_161826 from './20250419_161826';
import * as migration_20250424_123414 from './20250424_123414';
import * as migration_20250425_062810 from './20250425_062810';
import * as migration_20250428_040722 from './20250428_040722';
import * as migration_20250429_064728 from './20250429_064728';
import * as migration_20260202_133520 from './20260202_133520';
import * as migration_20260207_160718_add_vouchers from './20260207_160718_add_vouchers';
import * as migration_20260213_103900_fix_voucher_columns from './20260213_103900_fix_voucher_columns';
import * as migration_20260213_125418_add_voucher_product_scope from './20260213_125418_add_voucher_product_scope';
import * as migration_20260405_082700_add_users_sessions from './20260405_082700_add_users_sessions';
import * as migration_20260406_122212_add_featured_to_products from './20260406_122212_add_featured_to_products';
import * as migration_20260411_145244 from './20260411_145244';
import * as migration_20260411_175225 from './20260411_175225';
import * as migration_20260412_052437 from './20260412_052437';
import * as migration_20260412_072005 from './20260412_072005';
import * as migration_20260412_081913 from './20260412_081913';
import * as migration_20260418_193344_email_form_submission_completion_audit from './20260418_193344_email_form_submission_completion_audit';
import * as migration_20261213_085604 from './20261213_085604';
import * as migration_20261221_071525_add_site_settings from './20261221_071525_add_site_settings';

export const migrations = [
  {
    up: migration_20250312_121853.up,
    down: migration_20250312_121853.down,
    name: '20250312_121853',
  },
  {
    up: migration_20250314_140230.up,
    down: migration_20250314_140230.down,
    name: '20250314_140230',
  },
  {
    up: migration_20250318_095854.up,
    down: migration_20250318_095854.down,
    name: '20250318_095854',
  },
  {
    up: migration_20250321_094323.up,
    down: migration_20250321_094323.down,
    name: '20250321_094323',
  },
  {
    up: migration_20250330_034707.up,
    down: migration_20250330_034707.down,
    name: '20250330_034707',
  },
  {
    up: migration_20250407_053645.up,
    down: migration_20250407_053645.down,
    name: '20250407_053645',
  },
  {
    up: migration_20250410_045337.up,
    down: migration_20250410_045337.down,
    name: '20250410_045337',
  },
  {
    up: migration_20250415_101939.up,
    down: migration_20250415_101939.down,
    name: '20250415_101939',
  },
  {
    up: migration_20250419_161826.up,
    down: migration_20250419_161826.down,
    name: '20250419_161826',
  },
  {
    up: migration_20250424_123414.up,
    down: migration_20250424_123414.down,
    name: '20250424_123414',
  },
  {
    up: migration_20250425_062810.up,
    down: migration_20250425_062810.down,
    name: '20250425_062810',
  },
  {
    up: migration_20250428_040722.up,
    down: migration_20250428_040722.down,
    name: '20250428_040722',
  },
  {
    up: migration_20250429_064728.up,
    down: migration_20250429_064728.down,
    name: '20250429_064728',
  },
  {
    up: migration_20260202_133520.up,
    down: migration_20260202_133520.down,
    name: '20260202_133520',
  },
  {
    up: migration_20260207_160718_add_vouchers.up,
    down: migration_20260207_160718_add_vouchers.down,
    name: '20260207_160718_add_vouchers',
  },
  {
    up: migration_20260213_103900_fix_voucher_columns.up,
    down: migration_20260213_103900_fix_voucher_columns.down,
    name: '20260213_103900_fix_voucher_columns',
  },
  {
    up: migration_20260213_125418_add_voucher_product_scope.up,
    down: migration_20260213_125418_add_voucher_product_scope.down,
    name: '20260213_125418_add_voucher_product_scope',
  },
  {
    up: migration_20260405_082700_add_users_sessions.up,
    down: migration_20260405_082700_add_users_sessions.down,
    name: '20260405_082700_add_users_sessions',
  },
  {
    up: migration_20260406_122212_add_featured_to_products.up,
    down: migration_20260406_122212_add_featured_to_products.down,
    name: '20260406_122212_add_featured_to_products',
  },
  {
    up: migration_20260411_145244.up,
    down: migration_20260411_145244.down,
    name: '20260411_145244',
  },
  {
    up: migration_20260411_175225.up,
    down: migration_20260411_175225.down,
    name: '20260411_175225',
  },
  {
    up: migration_20260412_052437.up,
    down: migration_20260412_052437.down,
    name: '20260412_052437',
  },
  {
    up: migration_20260412_072005.up,
    down: migration_20260412_072005.down,
    name: '20260412_072005',
  },
  {
    up: migration_20260412_081913.up,
    down: migration_20260412_081913.down,
    name: '20260412_081913',
  },
  {
    up: migration_20260418_193344_email_form_submission_completion_audit.up,
    down: migration_20260418_193344_email_form_submission_completion_audit.down,
    name: '20260418_193344_email_form_submission_completion_audit',
  },
  {
    up: migration_20261213_085604.up,
    down: migration_20261213_085604.down,
    name: '20261213_085604',
  },
  {
    up: migration_20261221_071525_add_site_settings.up,
    down: migration_20261221_071525_add_site_settings.down,
    name: '20261221_071525_add_site_settings'
  },
];
