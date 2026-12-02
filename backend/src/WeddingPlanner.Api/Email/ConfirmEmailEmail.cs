using System.Net;
using WeddingPlanner.Infrastructure.Email;

namespace WeddingPlanner.Api.Email;

/// <summary>The "confirm your e-mail" mail sent after sign-up, in Georgian (default) or English.</summary>
public static class ConfirmEmailEmail
{
    private record Copy(
        string Subject, string Greeting, string Intro, string Button,
        string Validity, string Ignore, string Fallback);

    private static readonly Copy Ka = new(
        Subject: "{0}: დაადასტურე ელფოსტა",
        Greeting: "გამარჯობა!",
        Intro: "ამ ელფოსტით {0}-ზე ანგარიში შეიქმნა. დაადასტურე, რომ მისამართი შენია:",
        Button: "ელფოსტის დადასტურება",
        Validity: "ბმული 7 დღე მოქმედებს. ანგარიშით სარგებლობა მანამდეც შეგიძლია.",
        Ignore: "თუ ანგარიში შენ არ შეგიქმნია, უბრალოდ უგულებელყავი წერილი.",
        Fallback: "ღილაკი არ მუშაობს? დააკოპირე ეს ბმული ბრაუზერში:");

    private static readonly Copy En = new(
        Subject: "{0}: confirm your e-mail",
        Greeting: "Hi,",
        Intro: "An account on {0} was created with this e-mail address. Confirm that the address is yours:",
        Button: "Confirm e-mail",
        Validity: "The link works for 7 days. You can use your account in the meantime.",
        Ignore: "If you didn't create an account, you can ignore this email.",
        Fallback: "Button not working? Copy this link into your browser:");

    public static EmailMessage Build(string to, string link, string? lang, string brand)
    {
        var en = string.Equals(lang, "en", StringComparison.OrdinalIgnoreCase);
        var c = en ? En : Ka;
        var subject = string.Format(c.Subject, brand);
        var intro = string.Format(c.Intro, brand);

        var text =
            $"{c.Greeting}\n\n{intro}\n\n{link}\n\n{c.Validity}\n\n{c.Ignore}\n\n{brand}\n";

        // The same look as the password-reset mail (PasswordResetEmail).
        static string h(string s) => WebUtility.HtmlEncode(s);
        var html = $"""
            <!doctype html>
            <html lang="{(en ? "en" : "ka")}">
            <body style="margin:0;padding:24px 12px;background:#FAF7F2;color:#302B2D;font-family:Arial,'Noto Sans Georgian',sans-serif;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;">
                  <tr><td style="padding:32px 28px;">
                    <p style="margin:0 0 24px;font-size:18px;font-weight:bold;">{h(brand)}</p>
                    <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">{h(c.Greeting)}</p>
                    <p style="margin:0 0 24px;font-size:16px;line-height:1.5;">{h(intro)}</p>
                    <p style="margin:0 0 24px;">
                      <a href="{h(link)}" style="display:inline-block;padding:14px 24px;background:#29483F;color:#ffffff;text-decoration:none;border-radius:999px;font-size:16px;line-height:1.4;">{h(c.Button)}</a>
                    </p>
                    <p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:#585454;">{h(c.Validity)}</p>
                    <p style="margin:0 0 24px;font-size:14px;line-height:1.5;color:#585454;">{h(c.Ignore)}</p>
                    <p style="margin:0;font-size:13px;line-height:1.5;color:#6d6868;">{h(c.Fallback)}<br><a href="{h(link)}" style="color:#302B2D;word-break:break-all;">{h(link)}</a></p>
                  </td></tr>
                </table>
              </td></tr></table>
            </body>
            </html>
            """;

        return new EmailMessage(to, subject, text, html);
    }
}
