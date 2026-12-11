namespace WeddingPlanner.Domain.Entities;

/// <summary>
/// A message from a couple to a vendor. Since 2026-12-11 only a couple's account can write, and
/// CoupleId is the plan it wrote from; messages from before that have none (the form was open to
/// everyone then). The sender fields are what the writer typed into the form, so the business
/// can call or mail back: answers don't go through the site.
/// </summary>
public class Message
{
    public int Id { get; set; }

    public int? CoupleId { get; set; }
    public Couple? Couple { get; set; }

    public int VendorId { get; set; }
    public Vendor Vendor { get; set; } = null!;

    public string? SenderName { get; set; }
    public string? SenderEmail { get; set; }
    public string? SenderPhone { get; set; }

    public string Body { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}
