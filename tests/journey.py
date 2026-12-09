from playwright.sync_api import expect


def check(p, out, width):
    l = p.locator
    expect(l("#legend")).to_contain_text("Halifax")
    p.wait_for_function(
        "document.querySelector('#early').naturalWidth===720 && document.querySelector('#late').naturalWidth===720"
    )
    assert "id=CAN002014" in l("#drawer").get_attribute("href")
    p.screenshot(path=out / f"{width}.png")
    l("#after").click()
    expect(l("#swipe")).to_have_value("0")
    l("#city").select_option("halifax")
    expect(l("#title")).to_have_text("Halifax")
    l("#b").fill("London")
    l("#bList button").first.click()
    l("#metric").select_option("3")
    expect(l("#legend")).to_contain_text("%")
    l("#scrub").fill("2017")
    expect(l("#year")).to_have_text("2017")
    p.reload()
    expect(l("#year")).to_have_text("2017")
    expect(l("#title")).to_have_text("Halifax")
    expect(l("#legend")).to_contain_text("London")
    l("#remove").click()
    expect(l("#legend>div")).to_have_count(1)
    expect(l("#table tr")).to_have_count(14)
    assert l("#csv").get_attribute("href").startswith("blob:")
