const Encore = require('@terminal42/contao-build-tools');

module.exports = Encore('layout')
    .setOutputPath('public/')
    .setPublicPath('/{{PUBLIC_PATH}}')
    .addEntry('{{ENTRY}}-js', './layout/js/{{ENTRY}}.js')
    .addStyleEntry('{{ENTRY}}-css', './layout/scss/{{ENTRY}}.scss')
    .addStyleEntry('backend-css', './layout/scss/backend.scss')
    .getWebpackConfig()
;
