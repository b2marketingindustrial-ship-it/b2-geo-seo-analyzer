function readPackage(pkg) {
  if (pkg.name === 'next') {
    pkg.dependencies = pkg.dependencies || {};
    pkg.dependencies.postcss = '8.5.18';
    pkg.optionalDependencies = pkg.optionalDependencies || {};
    pkg.optionalDependencies.sharp = '0.35.0';
  }

  if (pkg.name === '@nestjs/platform-express') {
    pkg.dependencies = pkg.dependencies || {};
    pkg.dependencies.multer = '2.2.0';
  }

  if (pkg.name === '@nestjs/swagger') {
    pkg.dependencies = pkg.dependencies || {};
    pkg.dependencies['js-yaml'] = '4.3.0';
    pkg.dependencies.lodash = '4.18.1';
  }

  if (pkg.name === '@prisma/dev') {
    pkg.dependencies = pkg.dependencies || {};
    pkg.dependencies['find-my-way'] = '9.7.0';
  }

  return pkg;
}

module.exports = {
  hooks: {
    readPackage,
  },
};
