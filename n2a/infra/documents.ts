import registry from '../../engineering-docs.json';
import overviewImage from '../../planning/2026-11-04/reference/overview-v9.zh.jpg?url';
import compactImage from '../../planning/2026-11-04/reference/six-screens-v9.zh.jpg?url';
import architectureImage from '../assets/arch.png?url';
import sourceMap from '../../planning/2026-11-04/evidence/source-map.json?url';
import validation from '../../planning/2026-11-04/evidence/validation.json?url';
import originalConsole from '../../planning/2026-11-04/evidence/original-console.png?url';
import registryUrl from '../../engineering-docs.json?url';

// Build-time, explicit documentation roots only. Never load runs, .env or arbitrary files.
const raw = import.meta.glob([
  './content/*.md', '../docs/**/*.md', '../bench_env/docs/**/*.md',
  '!../docs/archive/**', '!../docs/pending/**',
  '../design-system/*.md', '../../planning/**/*.md',
  '../../modules/*.md', '../../README.md', '../../AGENTS.md', '../../UPSTREAM.md',
  '../README.md', '../README_zh.md', '../AGENTS.md', '../CONTRIBUTING.md',
  '../CHANGELOG.md', '../DISCLAIMER.md', '../bench_env/README.md',
  '../task_packages/luma-day-task/README.md', '../task_packages/luma-day-task/README.zh-CN.md',
  '../task_packages/luma-world-task/README.md',
  '../phone/ui/xiaoyi-v3/reference/SOURCES.md',
  '../scripts/dev/README.ui-verification.md',
  '../os/assets/app-icons/README.md',
  '../os/assets/weather-icons/README.md',
], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function sourcePath(key: string): string {
  if (key.startsWith('../../')) return key.slice(6);
  if (key.startsWith('../')) return 'n2a/' + key.slice(3);
  return 'n2a/infra/' + key.slice(2);
}
// Immutable documentation fixtures use the same public document IDs without
// overwriting current workspace or task files at those paths.
const archived = import.meta.glob('../../doc-inputs/**/*.md', {query:'?raw', import:'default', eager:true}) as Record<string,string>;
const archivedPrefix = '../../doc-inputs/';
export const documents = new Map([
  ...Object.entries(raw).map(([key, text]) => [sourcePath(key), text] as const),
  ...Object.entries(archived).map(([key, text]) => [key.slice(archivedPrefix.length), text] as const),
]);
export const documentPaths = new Set(documents.keys());
export const documentMeta = new Map(registry.documents.map(doc => [doc.path, doc]));
// Reviewed small artifacts only; raw experiment directories never enter the site.
const deliveryAssets = import.meta.glob([
  '../../planning/2026-11-11/reference/product-ui/*.webp',
  '../../planning/2026-11-11/reference/design-guide/*.webp',
  '../../planning/2026-11-11/reference/design-guide/sources.json',
  '../../planning/2026-11-11/evidence/design-guide-review.json',
  '../../planning/2026-11-11/reference/product-ui/sources.json',
  '../../planning/2026-11-11/evidence/illustrated-product-verification.json',
  '../../planning/2026-11-11/evidence/action-request-review.json',
  '../../planning/2026-11-11/evidence/single-indicator-review.json',
  '../../planning/2026-11-11/evidence/docs-localization-verification.json',
  '../os/assets/app-icons/sources.json',
  '../os/assets/weather-icons/sources.json',
  '../os/launcher/assets/sources.json',
  '../../planning/2026-11-11/evidence/launcher-harmony*.json',
  '../../planning/2026-11-11/evidence/launcher-harmony*.jpg',
  '../../planning/2026-11-11/evidence/overview-polish*.json',
  '../../planning/2026-11-11/evidence/overview-polish*.jpg',
  '../../planning/2026-11-11/evidence/resident-overview*.json',
  '../../planning/2026-11-11/evidence/resident-overview*.jpg',
  '../../planning/2026-11-11/evidence/launcher-icons.json',
  '../../planning/2026-11-11/evidence/launcher-icons.jpg',
  '../../planning/2026-11-06/evidence/celia-v2-*.png',
  '../../planning/2026-11-06/evidence/luma-live-*.json',
  '../../planning/2026-11-06/evidence/celia-v2-verification.json',
  '../../planning/2026-11-07/evidence/xiaoyi-v3-four-surfaces.jpg',
  '../../planning/2026-11-07/evidence/inline-command-three-states.jpg',
  '../../planning/2026-11-07/evidence/inline-command-verification.json',
  '../../planning/2026-11-08/evidence/inline-capsule-three-states.jpg',
  '../../planning/2026-11-08/evidence/inline-capsule-verification.json',
  '../../planning/2026-11-10/evidence/now-approval-meaning.jpg',
  '../../planning/2026-11-10/evidence/now-matters-bulk.jpg',
  '../../planning/2026-11-10/evidence/lock-clock.jpg',
  '../../planning/2026-11-10/evidence/approval-cleanup.jpg',
  '../../planning/2026-11-11/evidence/approval-inset-comparison.jpg',
  '../../planning/2026-11-11/evidence/approval-inset-verification.json',
  '../../planning/2026-11-10/evidence/approval-cleanup-verification.json',
  '../../planning/2026-11-10/evidence/lock-clock-verification.json',
  '../../planning/2026-11-10/evidence/now-matters-bulk-verification.json',
  '../../planning/2026-11-10/evidence/decision-hierarchy.jpg',
  '../../planning/2026-11-10/evidence/decision-hierarchy-verification.json',
  '../../planning/2026-11-10/evidence/shared-density-surfaces.jpg',
  '../../planning/2026-11-10/evidence/shared-density-verification.json',
  '../../planning/2026-11-10/evidence/compact-recommendations-v2.jpg',
  '../../planning/2026-11-10/evidence/notification-density-verification.json',
  '../../planning/2026-11-10/evidence/decision-clarity-verification.json',
  '../../planning/2026-11-07/evidence/deterministic-result.json',
], {query:'?url', import:'default', eager:true}) as Record<string,string>;
export const documentAssets = new Map([
  ['planning/2026-11-04/reference/overview-v9.zh.jpg', overviewImage],
  ['planning/2026-11-04/reference/six-screens-v9.zh.jpg', compactImage],
  ['planning/2026-11-04/evidence/source-map.json', sourceMap],
  ['planning/2026-11-04/evidence/validation.json', validation],
  ['planning/2026-11-04/evidence/original-console.png', originalConsole],
  ['n2a/assets/arch.png', architectureImage],
  ['engineering-docs.json', registryUrl],
  ['planning/2026-11-07/evidence/verification.json', '/infra/evidence/xiaoyi-v3/verification.json'],
  ...Object.entries(deliveryAssets).map(([path,url])=>[sourcePath(path),url] as [string,string]),
]);
