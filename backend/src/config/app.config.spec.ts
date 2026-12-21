import { AppConfig } from './app.config';
const demo = { DEMO_MODE: 'true', DATABASE_URL: 'postgres://db:5432/rca_demo' };
it('accepts the Compose database before opening a connection', () => {
  expect(new AppConfig(demo).demo).toBe(true);
});
it.each(['postgres://db/other', 'postgres://example.invalid/rca_demo'])(
  'refuses to seed %s',
  (url) => {
    expect(() => new AppConfig({ ...demo, DATABASE_URL: url })).toThrow(
      'isolated',
    );
  },
);
it('requires an explicit secret outside the demo', () => {
  expect(() => new AppConfig({ DATABASE_URL: demo.DATABASE_URL })).toThrow(
    'SESSION_SECRET',
  );
});
