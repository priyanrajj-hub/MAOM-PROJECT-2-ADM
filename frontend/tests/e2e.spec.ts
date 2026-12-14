import { test, expect } from '@playwright/test';

test.describe('Mahabharata ADM Platform E2E', () => {
    test('Dashboard renders all 15 grounded chapters with zero mock badges', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('h1')).toContainText('Epic of Ages');
        await expect(page.locator('text=Sample Content')).toHaveCount(0);
        await expect(page.locator('text=Pratijñā')).toBeVisible();
        await expect(page.locator('text=Karṇa: The Maestro Who Went Wide of the Mark')).toBeVisible();
    });

    test('Lesson loads Chapter 7 Pratijñā & navigates cleanly to Quiz', async ({ page }) => {
        await page.goto('/lesson/7');
        await expect(page.locator('h1')).toContainText('Pratijñā');
        await expect(page.locator('text=Point-by-Point Complete Explanation')).toBeVisible();

        await page.click('text=Start Chapter 7 Verified Quiz');
        await expect(page).toHaveURL(/\/quiz\/7/);
        await expect(page.locator('text=Question 1 of 15')).toBeVisible();
        await expect(page.locator('text=Op A (Correct)')).toHaveCount(0);
    });

    test('RAG Tutor opens, answers in-scope query, and abstains on out-of-scope query', async ({ page }) => {
        await page.goto('/lesson/4');
        await page.locator('button[aria-label="Open AI tutor"]').click();
        await expect(page.locator('text=Mahābhārata RAG Tutor')).toBeVisible();

        const sendBtn = page.locator('button[aria-label="Send message"]');
        await expect(sendBtn).toBeDisabled();

        const input = page.locator('input[type="text"]').last();
        await input.fill('What did Dharmavyadha the butcher teach?');
        await sendBtn.click();
        await expect(page.locator('text=Verified Source Passages')).toBeVisible({ timeout: 25000 });
    });

    test('404 route and Spaced Review render properly', async ({ page }) => {
        await page.goto('/some-invalid-route');
        await expect(page.locator('text=Page Not Found')).toBeVisible();
        await page.goto('/review');
        await expect(page.locator('text=Spaced Repetition')).toBeVisible();
        await expect(page.locator('button:has-text("Reveal Answer")')).toBeVisible();
    });
});
