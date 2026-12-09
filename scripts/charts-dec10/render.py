#!/usr/bin/env python3
"""رندر سه نمودار دسامبر ۱۰ با Playwright — فونت BNazanin، مقیاس ۲x، خروجی به download/"""
import asyncio, sys
from playwright.async_api import async_playwright

CHARTS = [
    ('/home/z/my-project/scripts/charts-dec10/chart1-timeline.html',
     '/home/z/my-project/download/نقشه-دسته‌ها-و-زمان‌بندی-رصدبان.png'),
    ('/home/z/my-project/scripts/charts-dec10/chart2-ai-tokens.html',
     '/home/z/my-project/download/وضعیت-توکن‌های-هوش-مصنوعی.png'),
    ('/home/z/my-project/scripts/charts-dec10/chart3-github-actions.html',
     '/home/z/my-project/download/پایداری-گیتهاب-اکشنز.png'),
]

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={'width': 1480, 'height': 900}, device_scale_factor=2)
        for src, dst in CHARTS:
            await page.goto('file://' + src)
            await page.wait_for_timeout(700)
            w = await page.evaluate("document.documentElement.scrollWidth")
            h = await page.evaluate("document.documentElement.scrollHeight")
            await page.set_viewport_size({'width': max(1480, w), 'height': max(900, h)})
            await page.wait_for_timeout(300)
            await page.screenshot(path=dst, full_page=True)
            print(f'OK {dst}  ({w}x{h})')
        await browser.close()

asyncio.run(main())
