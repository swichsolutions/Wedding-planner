using System.Net;
using WeddingPlanner.Infrastructure.Email;

namespace WeddingPlanner.Api.Email;

/// <summary>
/// The notice a business gets when a couple writes to it (2026-12-11, Beka). It says only that a
/// message came and leads to the inbox: the text, the writer's name and the phone number stay on
/// the site. So the mail can go to an account whose address was never confirmed (a mistyped one
/// would show a stranger nothing), and the business comes to its dashboard to read.
///
/// Georgian, with one English line under it: the mail's language cannot follow the page here,
/// because the one who pressed "send" is the couple and the reader is the business. It speaks to
/// the business as „თქვენ" (Beka's wording, „მოგივიდათ"), unlike the site and its other mails,
/// which say „შენ": keep the whole mail in one form.
/// </summary>
public static class NewMessageEmail
{
    /// <summary>
    /// A message that came while an earlier one of the last half hour is still unread brings no
    /// mail of its own: the earlier notice already leads to the same inbox. Keeps a burst (one
    /// couple writing three times, or a script) from filling a mailbox and the provider's daily
    /// allowance, which password resets share.
    /// </summary>
    public static readonly TimeSpan QuietAfterUnread = TimeSpan.FromMinutes(30);

    /// <summary>The dashboard's inbox; a signed-out reader is asked to sign in and lands there.</summary>
    public static string InboxLink(string origin) => $"{origin}/dashboard?tab=messages";

    private const string Subject = "{0}: ახალი შეტყობინება მოგივიდათ";
    private const string Greeting = "გამარჯობა!";
    private const string Intro = "წყვილმა მოგწერათ თქვენს პროფილზე „{0}“.";
    private const string Where = "ტექსტსა და საკონტაქტო მონაცემებს თქვენს ანგარიშში ნახავთ, განყოფილებაში „შეტყობინებები“.";
    private const string Button = "შეტყობინების ნახვა";
    private const string Why = "ამ წერილს იღებთ, რადგან {0}-ზე ბიზნესის პროფილი გაქვთ.";
    private const string Fallback = "ღილაკი არ მუშაობს? დააკოპირეთ ეს ბმული ბრაუზერში:";
    private const string English = "A couple wrote to you on {0}.";
    private const string EnglishLink = "Sign in to read the message";

    public static EmailMessage Build(string to, string link, string vendorName, string brand)
    {
        var subject = string.Format(Subject, brand);
        var intro = string.Format(Intro, vendorName.Trim());
        var why = string.Format(Why, brand);
        var english = string.Format(English, brand);

        var text =
            $"{Greeting}\n\n{intro}\n{Where}\n\n{link}\n\n{why}\n\n{english} {EnglishLink}:\n{link}\n\n{brand}\n";

        // The same look as the other account mails (ConfirmEmailEmail, PasswordResetEmail).
        static string h(string s) => WebUtility.HtmlEncode(s);
        var html = $"""
            <!doctype html>
            <html lang="ka">
            <body style="margin:0;padding:24px 12px;background:#FAF7F2;color:#302B2D;font-family:Arial,'Noto Sans Georgian',sans-serif;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:12px;">
                  <tr><td style="padding:32px 28px;">
                    <p style="margin:0 0 24px;font-size:18px;font-weight:bold;">{h(brand)}</p>
                    <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">{h(Greeting)}</p>
                    <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">{h(intro)}</p>
                    <p style="margin:0 0 24px;font-size:16px;line-height:1.5;">{h(Where)}</p>
                    <p style="margin:0 0 24px;">
                      <a href="{h(link)}" style="display:inline-block;padding:14px 24px;background:#29483F;color:#ffffff;text-decoration:none;border-radius:999px;font-size:16px;line-height:1.4;">{h(Button)}</a>
                    </p>
                    <p style="margin:0 0 24px;font-size:14px;line-height:1.5;color:#585454;">{h(why)}</p>
                    <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#6d6868;">{h(Fallback)}<br><a href="{h(link)}" style="color:#302B2D;word-break:break-all;">{h(link)}</a></p>
                    <p lang="en" style="margin:0;font-size:13px;line-height:1.5;color:#6d6868;">{h(english)} <a href="{h(link)}" style="color:#302B2D;">{h(EnglishLink)}</a></p>
                  </td></tr>
                </table>
              </td></tr></table>
            </body>
            </html>
            """;

        return new EmailMessage(to, subject, text, html);
    }
}
