import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../services/firebase_service.dart' as fb;

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen>
    with TickerProviderStateMixin {
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _loading = false;

  late AnimationController _headerController;
  late AnimationController _formController;
  late Animation<Offset> _headerSlide;
  late Animation<double> _formFade;
  late Animation<Offset> _formSlide;

  @override
  void initState() {
    super.initState();
    _headerController = AnimationController(
        vsync: this, duration: const Duration(milliseconds: 600));
    _formController = AnimationController(
        vsync: this, duration: const Duration(milliseconds: 700));

    _headerSlide = Tween<Offset>(begin: const Offset(0, -1), end: Offset.zero)
        .animate(CurvedAnimation(parent: _headerController, curve: Curves.easeOut));
    _formFade = Tween<double>(begin: 0, end: 1)
        .animate(CurvedAnimation(parent: _formController, curve: Curves.easeOut));
    _formSlide = Tween<Offset>(begin: const Offset(0, 0.15), end: Offset.zero)
        .animate(CurvedAnimation(parent: _formController, curve: Curves.easeOut));

    _headerController.forward();
    Future.delayed(const Duration(milliseconds: 200), () => _formController.forward());
  }

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _headerController.dispose();
    _formController.dispose();
    super.dispose();
  }

  Future<void> _register() async {
    final name = _nameController.text.trim();
    final email = _emailController.text.trim();
    final password = _passwordController.text;

    if (name.isEmpty || email.isEmpty || password.isEmpty) {
      _showError('Please fill all fields');
      return;
    }
    if (password.length < 6) {
      _showError('Password must be at least 6 characters');
      return;
    }

    setState(() => _loading = true);
    try {
      final userData = await fb.registerUser(name, email, password, 'passenger');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Welcome! 🎉 Account created!'), backgroundColor: AppColors.success),
      );
      Navigator.of(context).pushReplacementNamed('/home', arguments: {'user': userData});
    } catch (err) {
      if (!mounted) return;
      String msg = 'Something went wrong. Please try again.';
      final e = err.toString();
      if (e.contains('email-already-in-use')) {
        msg = 'An account with this email already exists';
      } else if (e.contains('invalid-email')) {
        msg = 'Please enter a valid email address';
      } else if (e.contains('weak-password')) {
        msg = 'Password should be at least 6 characters';
      }
      _showError(msg);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showError(String msg) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(msg), backgroundColor: AppColors.danger));
  }

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.of(context).padding.top;

    return Scaffold(
      backgroundColor: AppColors.bgLight,
      body: Column(
        children: [
          SlideTransition(
            position: _headerSlide,
            child: Container(
              width: double.infinity,
              padding: EdgeInsets.only(top: topPadding + 20, bottom: 60, left: AppSpacing.xxl, right: AppSpacing.xxl),
              decoration: const BoxDecoration(color: AppColors.primary),
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  // Back button
                  Positioned(
                    top: 0, left: -AppSpacing.sm,
                    child: IconButton(
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(Icons.arrow_back, color: AppColors.textOnPrimary),
                      style: IconButton.styleFrom(backgroundColor: Colors.white24),
                    ),
                  ),
                  Center(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 16),
                      child: Column(children: const [
                        Text('📋', style: TextStyle(fontSize: 44)),
                        SizedBox(height: AppSpacing.sm),
                        Text('Create Account',
                            style: TextStyle(fontSize: AppFontSizes.xxl, fontWeight: FontWeight.w800,
                                color: AppColors.textOnPrimary, letterSpacing: 1)),
                        SizedBox(height: AppSpacing.xs),
                        Text('Join Ola Cabs', style: TextStyle(fontSize: AppFontSizes.md, color: Color(0xBFFFFFFF))),
                      ]),
                    ),
                  ),
                  Positioned(
                    bottom: -60, left: -AppSpacing.xxl, right: -AppSpacing.xxl,
                    child: Container(height: 60, decoration: const BoxDecoration(
                      color: AppColors.bgLight,
                      borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
                    )),
                  ),
                ],
              ),
            ),
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xxl),
              child: FadeTransition(
                opacity: _formFade,
                child: SlideTransition(
                  position: _formSlide,
                  child: Container(
                    padding: const EdgeInsets.all(AppSpacing.xxl),
                    decoration: BoxDecoration(
                      color: AppColors.bgCard, borderRadius: BorderRadius.circular(AppRadius.xl), boxShadow: AppShadows.lg),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text('Sign up to request rides 🚀',
                            style: TextStyle(fontSize: AppFontSizes.xl, fontWeight: FontWeight.w700, color: AppColors.text)),
                        const SizedBox(height: AppSpacing.md),
                        _buildInput(icon: '👤', hint: 'Full Name', controller: _nameController),
                        const SizedBox(height: AppSpacing.md),
                        _buildInput(icon: '📧', hint: 'Email address', controller: _emailController, keyboardType: TextInputType.emailAddress),
                        const SizedBox(height: AppSpacing.md),
                        _buildInput(icon: '🔒', hint: 'Password (min. 6 characters)', controller: _passwordController, obscure: true),
                        const SizedBox(height: AppSpacing.lg),
                        SizedBox(height: 52, child: ElevatedButton(
                          onPressed: _loading ? null : _register,
                          child: _loading
                              ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: AppColors.textOnPrimary))
                              : const Text('Create Account'),
                        )),
                        const SizedBox(height: AppSpacing.xl),
                        Center(
                          child: GestureDetector(
                            onTap: () => Navigator.of(context).pushReplacementNamed('/login'),
                            child: RichText(text: const TextSpan(
                              style: TextStyle(color: AppColors.textSecondary, fontSize: AppFontSizes.md),
                              children: [
                                TextSpan(text: 'Already have an account? '),
                                TextSpan(text: 'Sign In', style: TextStyle(color: AppColors.primary, fontWeight: FontWeight.w700)),
                              ],
                            )),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInput({required String icon, required String hint, required TextEditingController controller,
      TextInputType keyboardType = TextInputType.text, bool obscure = false}) {
    return Container(
      decoration: BoxDecoration(color: AppColors.inputBg, borderRadius: BorderRadius.circular(AppRadius.md)),
      child: Row(children: [
        Padding(padding: const EdgeInsets.only(left: AppSpacing.lg), child: Text(icon, style: const TextStyle(fontSize: 18))),
        Expanded(child: TextField(
          controller: controller, keyboardType: keyboardType, obscureText: obscure,
          style: const TextStyle(fontSize: AppFontSizes.md, color: AppColors.text),
          decoration: InputDecoration(hintText: hint, border: InputBorder.none,
              contentPadding: const EdgeInsets.symmetric(horizontal: AppSpacing.md, vertical: AppSpacing.lg)),
        )),
      ]),
    );
  }
}
