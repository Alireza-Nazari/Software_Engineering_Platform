import { expect, test } from '@playwright/test';

const LESSON = '/learn/1-python/basics/mutability-and-aliasing/';

test.describe('review and assessments', () => {
  test('opening a lesson adds its cards; a card can be reviewed with the keyboard and undone', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(LESSON);
    const status = page.locator('.lesson-cards-panel .deck-status');
    await status.scrollIntoViewIfNeeded();
    await expect(status).toContainText('cards in your review deck');

    await page.goto('/review/');
    await expect(page.getByRole('tab', { name: /Today/ })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: 'Start review' }).click();
    const card = page.locator('.review-card');
    await expect(card).toContainText('Question');
    await page.getByRole('button', { name: /Show answer/ }).click();
    await expect(card.locator('.review-answer')).toBeVisible();
    const before = await page.locator('.review-count[data-kind="fresh"]').innerText();
    await page.keyboard.press('3');
    await expect(page.locator('.review-count[data-kind="learning"]')).toContainText('1');
    await page.keyboard.press('u');
    await expect(page.locator('.review-count[data-kind="fresh"]')).toHaveText(before);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Start review' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('custom cards can be created in the deck browser', async ({ page }) => {
    await page.goto('/review/?tab=cards');
    await page.getByRole('button', { name: 'New card' }).click();
    await page.getByLabel('Question').fill('What does `is` compare?');
    await page.getByLabel('Answer').fill('Object identity.');
    await page.getByRole('button', { name: 'Add card' }).click();
    await expect(page.locator('.card-row', { hasText: 'What does is compare?' })).toBeVisible();
  });

  test('the lesson quiz explains every option after checking and offers retries', async ({ page }) => {
    await page.goto(`${LESSON}#quiz`);
    const quiz = page.locator('section.quiz').first();
    await quiz.locator('.quiz-q').first().locator('input').first().check();
    await quiz.getByRole('button', { name: 'Check answers' }).click();
    await expect(quiz.locator('.quiz-result')).toBeVisible();
    await expect(quiz.locator('.quiz-explanation').first()).toBeVisible();
    await expect(quiz.getByRole('button', { name: /Retry/ })).toBeVisible();
    await quiz.getByRole('button', { name: /Retake quiz/ }).click();
    await expect(quiz.getByRole('button', { name: 'Check answers' })).toBeVisible();
  });

  test('assessments list topic quizzes and the report shows evidence', async ({ page }) => {
    await page.goto('/assessments/');
    await page.locator('a.assess-card').first().click();
    const quiz = page.locator('section.quiz');
    await quiz.locator('.quiz-q').first().locator('input').first().check();
    await quiz.getByRole('button', { name: 'Check answers' }).click();
    await expect(quiz.locator('.quiz-result')).toBeVisible();
    await page.goto('/assessments/report/');
    await expect(page.getByRole('heading', { name: 'What to study next' })).toBeVisible();
  });
});
