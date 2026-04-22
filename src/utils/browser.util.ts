/** @format */

import puppeteer, { Browser } from "puppeteer";

let browser: Browser | null = null;
let launching = false;

export async function getBrowser(): Promise<Browser> {
    if (browser?.connected) return browser;

    // Avoid parallel launches if two requests arrive simultaneously
    if (launching) {
        await new Promise<void>(resolve => setTimeout(resolve, 200));
        return getBrowser();
    }

    launching = true;
    try {
        browser = await puppeteer.launch({
            headless: true,
            args: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",   // prevents OOM crashes in constrained envs
                "--disable-gpu",
            ],
        });
        browser.on("disconnected", () => { browser = null; });
        return browser;
    } finally {
        launching = false;
    }
}

export async function closeBrowser(): Promise<void> {
    if (browser) {
        await browser.close().catch(() => {});
        browser = null;
    }
}
