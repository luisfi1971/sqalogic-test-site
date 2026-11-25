import { describe, it, expect } from "vitest";
import { launch, BASE_URL, uniqueEmail } from "./_helpers.mts";

/**
 * Payment gateway scenarios driven by card number (BlazeMeter SV demo).
 * Same journey whether /api/payments hits the real gateway or a virtual
 * service — that's the point of the demo.
 *
 * Production doesn't have the gateway yet, so this only runs when
 * E2E_BASE_URL points at a local server or the demo preview.
 */
describe.skipIf(!process.env.E2E_BASE_URL)("E2E: payment gateway scenarios", () => {
  it("E-04 declined → gateway error → timeout → approved", async () => {
    const { bro, vibe } = await launch();
    try {
      const typeInto = async (selector: string, text: string) => {
        const el = await vibe.find(selector);
        await el.click();
        await el.type(text);
      };
      const clickByText = async (re: RegExp) => {
        for (const b of await vibe.findAll("button")) {
          if (re.test(await b.text())) return b.click();
        }
        throw new Error(`no button matching ${re}`);
      };
      const waitPath = async (p: string) => {
        const start = Date.now();
        while (Date.now() - start < 15000) {
          if ((await vibe.url()).includes(p)) return;
          await vibe.wait(150);
        }
        throw new Error(`timeout waiting for path ${p}, url=${await vibe.url()}`);
      };

      // Register → search → select → book → payment (same as E-01)
      const password = "secret123";
      await vibe.go(`${BASE_URL}/register`);
      await typeInto('[data-field="name"]', "E04 User");
      await typeInto('input[type="email"]', uniqueEmail("e04"));
      const pws = await vibe.findAll('input[type="password"]');
      await pws[0].click(); await pws[0].type(password);
      await pws[1].click(); await pws[1].type(password);
      await vibe.find({ role: "button", text: "Register" }).click();
      await vibe.waitUntil.url(`${BASE_URL}/search`);
      await clickByText(/search flights|find flights/i);
      await waitPath("/results");
      await clickByText(/^Select$/);
      await waitPath("/book");
      const inputs = await vibe.findAll("form input");
      await inputs[1].click(); await inputs[1].type("AB12345");
      const seatId = (await vibe.evaluate(
        `document.querySelector('[data-seat-status="free"]').getAttribute('data-seat-id')`
      )) as string;
      await vibe.find(`[data-seat-id="${seatId}"]`).click();
      await clickByText(/continue to payment/i);
      await waitPath("/payment");

      await typeInto('input[placeholder="12/28"]', "12/28");
      await typeInto('input[placeholder="123"]', "123");

      const payWith = async (card: string) => {
        const field = await vibe.find('input[placeholder*="4242"]');
        await vibe.evaluate(`(() => {
          const el = document.querySelector('input[placeholder*="4242"]');
          const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
          set.call(el, '');
          el.dispatchEvent(new Event('input', { bubbles: true }));
        })()`);
        await field.click();
        await field.type(card);
        await vibe.find('[data-testid="pay-submit"]').click();
        await vibe.find('[data-testid="confirm-modal-ok"]').click();
      };
      const waitForError = async (re: RegExp) => {
        const start = Date.now();
        let last = "";
        while (Date.now() - start < 20000) {
          last = (await vibe.evaluate(
            `document.querySelector('[data-testid="payment-error"]')?.textContent ?? ''`
          )) as string;
          if (re.test(last)) return;
          await vibe.wait(200);
        }
        throw new Error(`payment error never matched ${re} (last: "${last}")`);
      };

      await payWith("4000000000000002");
      await waitForError(/card declined/i);

      await payWith("4000000000000000");
      await waitForError(/unavailable/i);

      const started = Date.now();
      await payWith("4000000000000119");
      await waitForError(/timed out/i);
      expect(Date.now() - started).toBeGreaterThan(7000);
      expect(await vibe.url()).toContain("/payment");

      await payWith("4111111111111111");
      const ref = await vibe.find('[data-testid="booking-ref"]');
      expect((await ref.text()).trim()).toMatch(/^BK-/);
    } finally {
      await bro.stop();
    }
  });
});
