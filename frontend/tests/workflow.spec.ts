import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

async function login(page: Page, role: string) {
    await page.goto('/auth/login');
    await expect(page.getByRole('button', { name: role, exact: true })).toBeVisible();
    if (process.env.PREVIEW_SHOTS) await page.screenshot({ path: '../.local/login.png' });

    await page.getByRole('button', { name: role, exact: true }).click();
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    await expect(page.getByText('เชื่อมต่อแล้ว', { exact: true })).toBeVisible();
    await expect(page.locator('.item').first()).toBeVisible();
}

test('search, group change and audit across two sessions', async ({ browser }) => {
    const a = await browser.newPage({ baseURL: process.env.TEST_URL || 'http://localhost:3000', viewport: { width: 1366, height: 850 } });
    const b = await browser.newPage({ baseURL: process.env.TEST_URL || 'http://localhost:3000' });
    const errors: string[] = [];
    for (const page of [a, b]) page.on('pageerror', (e) => errors.push(e.message));
    await login(a, 'รับเรื่อง');
    await login(b, 'เจ้าของงาน');
    if (process.env.PREVIEW_SHOTS) await a.screenshot({ path: '../.local/queue.png' });

    await a.getByRole('searchbox').fill('invoice');
    await expect(a.locator('.item')).toHaveCount(1);
    await expect(a.locator('.item')).toContainText('C-002');
    await a.getByRole('searchbox').clear();
    await expect(a.locator('.item')).toHaveCount(12);
    const message = 'ทดสอบสองหน้าจอ ' + Date.now();
    const total = Number(await b.locator('.tabs span').first().innerText());
    await a.getByRole('button', { name: 'เพิ่มข้อร้องเรียน' }).click();
    await a.getByLabel('ข้อความจากลูกค้า').fill(message);
    await a.getByLabel('มีข้อมูลคำสั่งซื้อหรือสินค้า').check();
    await a.locator('[name=ordered]').fill('10');
    await a.locator('[name=delivery_note]').fill('10');
    await a.locator('[name=received]').fill('8');
    await a.getByRole('button', { name: 'บันทึกข้อร้องเรียน' }).click();
    await expect(b.locator('.tabs span').first()).toHaveText(String(total + 1));
    const row = (p: Page) => p.locator('.item').filter({ hasText: message });
    await row(a).click();
    await expect(a.locator('dialog')).toContainText('แนะนำกลุ่ม A');
    await a.getByRole('button', { name: 'แก้ไขข้อร้องเรียน' }).click();
    await a.locator('.suggest-card').getByRole('button', { name: 'ใช้กลุ่มนี้' }).click();
    await a.locator('[name=reason]').fill('ตรวจเอกสารแล้ว');
    await a.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
    await expect(row(b)).toContainText('รับน้อยกว่าเอกสาร');
    await row(b).click();
    await b.getByRole('button', { name: 'แก้ไขข้อร้องเรียน' }).click();
    await b.getByRole('combobox', { name: 'กลุ่มปัญหา' }).click();
    await b.getByRole('option', { name: /B · ส่งน้อยกว่ายอดสั่ง/ }).click();
    await b.locator('[name=reason]').fill('เอกสารฉบับแก้ไข');
    await b.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
    await expect(row(a)).toContainText('ส่งน้อยกว่ายอดสั่ง');
    await expect(a.locator('.tabs span').first()).toHaveText(String(total + 1));
    await row(a).click();
    await a.getByText('ดูประวัติเรื่องนี้').click();
    await expect(a.locator('.log').first()).toContainText('owner@demo.local');
    await expect(a.locator('.log').nth(1)).toContainText('agent@demo.local');
    await a.goto('/follow-up');
    await expect(a.locator('.compare').first()).toContainText('6 เรื่อง');
    await expect(a.locator('.compare').first()).toContainText('2 เรื่อง');
    await a.goto('/groups?id=A');
    await expect(a.getByText('สรุปสาเหตุ', { exact: true })).toBeVisible();
    await a.goto('/review');
    await a.setViewportSize({ width: 390, height: 844 });
    await expect(a.locator('.item').first()).toBeVisible();
    await a.locator('.item').filter({ hasText: 'C-001' }).click();
    await expect(a.locator('dialog')).toContainText('ตรวจข้อมูลเพิ่ม');
    if (process.env.PREVIEW_SHOTS) await a.screenshot({ path: '../.local/mobile.png' });

    expect(await a.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await a.keyboard.press('Escape');
    await expect(a.locator('dialog')).toHaveCount(0);
    expect(errors).toEqual([]);
    await a.close();
    await b.close();
});

test('review a cause, cite evidence and record a corrective action', async ({ page }) => {
    await login(page, 'เจ้าของงาน');
    await page.goto('/groups?id=B');
    await expect(page.locator('h1')).toContainText('ส่งน้อยกว่ายอดสั่ง');
    const action = (name: string) => page.getByRole('button', { name, exact: true });
    const dialog = page.getByRole('dialog');
    const submit = async (name: string) => {
        await dialog.getByRole('button', { name, exact: true }).click();
        await expect(dialog).toHaveCount(0);
    };
    await expect(page.getByText('วิเคราะห์สาเหตุ', { exact: true })).toBeVisible();
    if (await action('เปิดสอบใหม่').isVisible()) {
        await action('เปิดสอบใหม่').click();
        await dialog.locator('[name=reason]').fill('ตรวจหลักฐานอีกครั้ง');
        await submit('เปิดสอบใหม่');
    }

    await action('ยืนยันสาเหตุ').click();
    await dialog.locator('[name=stage]').fill('ระบบคำสั่งซื้อ');
    await dialog.locator('[name=cause]').fill('ปิดยอดค้างเมื่อจัดได้เพียงแปดกล่อง');
    await dialog.locator('[name=rationale]').fill('ตรวจประวัติการสั่งและข้อความจากระบบคลังตรงกัน');
    await dialog.getByRole('button', { name: 'ยืนยันสาเหตุ' }).click();
    await expect(dialog.getByRole('alert')).toContainText('เลือกหลักฐานก่อนยืนยัน');
    for (const box of await dialog.getByRole('checkbox').all()) await box.check();
    await submit('ยืนยันสาเหตุ');
    await action('เพิ่มมาตรการ').click();
    const measure = 'ทวนยอดค้าง ' + Date.now();
    await dialog.locator('[name=measure]').fill(measure);
    await dialog.getByRole('button', { name: 'กำหนดส่ง', exact: true }).click();
    await page.getByRole('button', { name: 'เดือนถัดไป' }).click();
    await page.locator('.rdp-day:not(.rdp-outside) button').filter({ hasText: /^15$/ }).click();
    await expect(dialog.locator('[name=due]')).toHaveValue(/^\d{4}-\d{2}-15$/);
    await submit('เพิ่มมาตรการ');
    await page.goto('/follow-up');
    const card = page.locator('section').filter({ hasText: measure });
    await card.getByRole('button', { name: 'เริ่มดำเนินการ' }).click();
    await card.getByRole('button', { name: 'บันทึกวันเริ่มใช้' }).click();
    await card.locator('textarea').fill('เริ่มติดตามรอบใหม่');
    await card.getByRole('button', { name: 'บันทึกผลการติดตาม' }).click();
    await expect(card).toContainText('ติดตามแล้ว');
    if (process.env.PREVIEW_SHOTS) await page.screenshot({ path: '../.local/report.png' });
});
test('Resolve intake, group suggestion, editing and navigation', async ({ page }) => {
    await login(page, 'รับเรื่อง');
    const marker = 'SO-' + Date.now();
    await page.getByRole('button', { name: 'เพิ่มข้อร้องเรียน' }).click();
    await page.getByLabel('ข้อความจากลูกค้า').fill(marker);
    await page.getByLabel('มีข้อมูลคำสั่งซื้อหรือสินค้า').check();
    await page.locator('[name=order_no]').fill(marker);
    await page.locator('[name=delivery_note]').fill('10');
    await page.locator('[name=received]').fill('8');
    await page.getByRole('combobox', { name: 'กลุ่มปัญหา' }).fill('รับน้อย');
    await page.getByRole('option', { name: /รับน้อย.*แนะนำ/ }).click();
    await page.getByRole('button', { name: 'บันทึกข้อร้องเรียน' }).click();
    const row = page.locator('.item').filter({ hasText: marker });
    await expect(row).toContainText('รับน้อยกว่าเอกสาร');
    await row.click();
    await page.getByRole('button', { name: 'แก้ไขข้อร้องเรียน' }).click();
    await page.getByLabel('ข้อความจากลูกค้า').fill(marker + ' edited');
    await page.locator('[name=reason]').fill('QA');
    await page.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
    await expect(row).toContainText('edited');
    await page.goto('/overview');
    await page.getByLabel('ช่วงเวลา').click();
    await page.getByRole('option', { name: 'วันนี้', exact: true }).click();
    await expect(page.locator('.metrics strong').first()).not.toHaveText('0');
    await page.goto('/organization');
    await expect(page.getByText('เฉพาะผู้ดูแลระบบเท่านั้น')).toBeVisible();
});
test('Resolve department management and audit', async ({ page }) => {
    await login(page, 'ผู้ดูแล');
    const name = 'แผนก ' + Date.now();
    await page.goto('/organization');
    await page.getByRole('button', { name: /เพิ่มแผนก/ }).click();
    await page.locator('dialog input[name=name]').fill(name);
    await page.getByRole('button', { name: 'บันทึก' }).click();
    await expect(page.getByText(name, { exact: false }).first()).toBeVisible();
    await page.goto('/logs');
    await page.getByLabel('ค้นหาประวัติ').fill(name);
    await expect(page.locator('.master section')).toContainText(name);
});
test('Resolve board, tasks and action center', async ({ page }) => {
    await login(page, 'เจ้าของงาน');
    await page.goto('/overview');
    await expect(page.getByRole('heading', { name: 'ภาระงานทีม' })).toBeVisible();
    await page.goto('/groups?view=board');
    await page.locator('.issue').filter({ hasText: 'สินค้าเสียหาย' }).first().locator('a.issue-open').click();
    await expect(page.locator('#add-task')).toBeVisible();
    const title = 'ตรวจรับ ' + Date.now();
    await page.locator('input[name=title]').fill(title);
    await page.getByRole('button', { name: 'เพิ่มงาน', exact: true }).click();
    await page.getByLabel(title).check();
    await expect(page.getByLabel(title)).toBeChecked();
    await expect(page.getByText('ประวัติกิจกรรม', { exact: true })).toBeVisible();
    await expect(page.getByText(/toggle ·/).first()).toBeVisible();
    await page.goto('/actions');
    await page.locator('.record button').first().click();
    await expect(page.getByRole('dialog')).toContainText('ข้อสรุปรุ่น');
});

test('signed-out route redirects to login', async ({ page }) => {
    await page.goto('/groups');
    await expect(page).toHaveURL(/auth\/login/);
});
test('preserves a plan draft when another session changes the group', async ({ browser }) => {
    const baseURL = process.env.TEST_URL || 'http://localhost:3000';
    const first = await browser.newPage({ baseURL });
    const second = await browser.newPage({ baseURL });

    try {
        for (const page of [first, second]) {
            await login(page, 'เจ้าของงาน');
            await page.goto('/groups?view=board');
            await page.locator('.issue').filter({ hasText: 'สินค้าเสียหาย' }).first().locator('a.issue-open').click();
            await expect(page.locator('#plan-form')).toBeVisible();
        }

        const draft = first.locator('#plan-form input[name=blocker]');
        await draft.fill('ร่างของฉัน');
        await second.locator('#plan-form input[name=blocker]').fill('ข้อมูลจากอีกหน้าจอ');
        await second.locator('#plan-form').getByRole('button', { name: 'บันทึกการเปลี่ยนแปลง' }).click();
        await expect(first.locator('#plan-form [role=alert]')).toContainText('ข้อมูลจากอีกหน้าจอ');
        await expect(draft).toHaveValue('ร่างของฉัน');
        await first.getByRole('button', { name: 'ทิ้งร่างและโหลดข้อมูลล่าสุด' }).click();
        await expect(draft).toHaveValue('ข้อมูลจากอีกหน้าจอ');
    } finally {
        await first.close();
        await second.close();
    }
});

test('Thai calendar preserves local time and constrains the end date', async ({ page }) => {
    await login(page, 'รับเรื่อง');
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await page.getByLabel('ช่วงเวลา').click();
    await page.getByRole('option', { name: 'กำหนดเอง' }).click();
    await button('จากวันที่').click();
    await page.locator('.rdp-day:not(.rdp-outside) button').filter({ hasText: /^12$/ }).click();
    await expect(page).toHaveURL(/from=\d{4}-\d{2}-12/);
    await button('ถึงวันที่').click();
    await expect(page.locator('.rdp-day:not(.rdp-outside) button').filter({ hasText: /^11$/ })).toBeDisabled();
    await page.keyboard.press('Escape');
    await button('จากวันที่').click();
    await button('ล้างวันที่').click();
    await expect(page).not.toHaveURL(/from=/);
    await page.setViewportSize({ width: 390, height: 844 });
    await button('เพิ่มข้อร้องเรียน').click();
    await button('เวลารับเรื่อง').click();
    await page.getByLabel('ชั่วโมง').selectOption('09');
    await page.getByLabel('นาที').selectOption('35');
    await button('ตกลง').click();
    await expect(page.locator('input[name=when]')).toHaveValue(/T09:35$/);
    await button('เวลารับเรื่อง').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toBeVisible();
    await expect(page.locator('.rdp-root')).toHaveCount(0);
});
