using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace WeddingPlanner.Infrastructure.Data.Migrations
{
    /// <summary>
    /// The six seeded articles get a short title for search results (SeoTitleKa): their headlines
    /// are 50–70 Georgian letters, and Google draws about 37 before it cuts (SEO round of
    /// 2026-12-08). Only where none is set yet, so a title typed in the admin panel stays.
    /// </summary>
    public partial class BlogSeoTitles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE \"ContentPages\" SET \"SeoTitleKa\" = 'ქორწილის დაგეგმვა: პირველი 6 ნაბიჯი' WHERE \"Type\" = 0 AND \"Slug\" = 'saidan-davitsyo-qortsilis-dagegmva' AND \"SeoTitleKa\" IS NULL;");
            migrationBuilder.Sql("UPDATE \"ContentPages\" SET \"SeoTitleKa\" = 'ქორწილის ბიუჯეტი: როგორ გადავანაწილოთ' WHERE \"Type\" = 0 AND \"Slug\" = 'qortsilis-biujeti' AND \"SeoTitleKa\" IS NULL;");
            migrationBuilder.Sql("UPDATE \"ContentPages\" SET \"SeoTitleKa\" = 'ქორწილის სტუმრების სია: ვინ დავპატიჟოთ' WHERE \"Type\" = 0 AND \"Slug\" = 'stumrebis-sia' AND \"SeoTitleKa\" IS NULL;");
            migrationBuilder.Sql("UPDATE \"ContentPages\" SET \"SeoTitleKa\" = 'როგორ ავირჩიოთ საქორწილო დარბაზი' WHERE \"Type\" = 0 AND \"Slug\" = 'rogor-avirchiot-darbazi' AND \"SeoTitleKa\" IS NULL;");
            migrationBuilder.Sql("UPDATE \"ContentPages\" SET \"SeoTitleKa\" = 'ქორწილის დღის განრიგი: როგორ დავგეგმოთ' WHERE \"Type\" = 0 AND \"Slug\" = 'qortsilis-dghis-ganrigi' AND \"SeoTitleKa\" IS NULL;");
            migrationBuilder.Sql("UPDATE \"ContentPages\" SET \"SeoTitleKa\" = 'ქორწილის მოსაწვევის ტექსტი: რა დავწეროთ' WHERE \"Type\" = 0 AND \"Slug\" = 'onlain-mosatsvevi' AND \"SeoTitleKa\" IS NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE \"ContentPages\" SET \"SeoTitleKa\" = NULL WHERE \"Type\" = 0 AND \"Slug\" IN ('saidan-davitsyo-qortsilis-dagegmva', 'qortsilis-biujeti', 'stumrebis-sia', 'rogor-avirchiot-darbazi', 'qortsilis-dghis-ganrigi', 'onlain-mosatsvevi');");
        }
    }
}
