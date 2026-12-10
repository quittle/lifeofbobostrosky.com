const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const MiniCssExtractPlugin = require("mini-css-extract-plugin");
const CopyWebpackPlugin = require("copy-webpack-plugin");
const FaviconsWebpackPlugin = require("favicons-webpack-plugin");

const config = {
  mode: "development",
  entry: {
    index: ["./dist/react-build.js"],
  },
  output: {
    path: path.resolve(__dirname, "dist", "public"),
    filename: "[name]-[contenthash].js",
  },
  stats: "verbose",
  module: {
    rules: [
      {
        test: /\.(html)$/,
        use: {
          loader: "html-loader",
          options: {
            esModule: false,
          },
        },
      },
      {
        test: /\.(ts)$/,
        use: {
          loader: "ts-loader",
          options: {
            configFile: `${__dirname}/tsconfig.json`,
            onlyCompileBundledFiles: true,
          },
        },
      },
      {
        test: /\.(svg)$/i,
        use: [
          {
            loader: "file-loader",
            options: {
              esModule: false,
            },
          },
        ],
      },
      {
        test: /\.(png|jpe?g|bmp)$/i,
        oneOf: [
          {
            resourceQuery: /domainQualified/,
            loader: "file-loader",
            options: {
              publicPath: "https://lifeofbobostrosky.com/",
              esModule: false,
            },
          },
          {
            use: [
              {
                loader: "file-loader",
                options: {
                  esModule: false,
                },
              },
              "webpack-image-resize-loader",
            ],
          },
        ],
      },
      {
        test: /\.css$/,
        use: [
          MiniCssExtractPlugin.loader,
          {
            loader: "css-loader",
            options: {
              esModule: false,
            },
          },
        ],
      },
    ],
  },
  resolve: {
    extensions: [".css", ".js", ".ts"],
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: "./dist/react-build.html",
      filename: "[name].html",
    }),
    new MiniCssExtractPlugin({
      filename: "index-[contenthash].css",
    }),
    new CopyWebpackPlugin({
      patterns: ["config/.s3uploadconfig.json"],
    }),
    new FaviconsWebpackPlugin({
      logo: "./src/images/favicon-512.png",
      prefix: "/",
      inject: false,
      devMode: "webapp",
      favicons: {
        appName: "Life of Bob Ostrosky",
        icons: {
          favicons: true,
          android: false,
          appleIcon: false,
          appleStartup: false,
          windows: false,
          yandex: false,
        },
      },
    }),
  ],
};

module.exports = config;
