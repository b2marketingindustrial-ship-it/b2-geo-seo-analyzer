function readPackage(pkg) {
  if (pkg.name === 'next') {
    pkg.dependencies = pkg.dependencies || {};
    pkg.dependencies.postcss = '8.5.18';
  }

  if (pkg.name === '@nestjs/platform-express') {
    pkg.dependencies = pkg.dependencies || {};
    pkg.dependencies.multer = '2.2.0';
  }

  return pkg;
}

module.exports = {
  hooks: {
    readPackage,
  },
};
